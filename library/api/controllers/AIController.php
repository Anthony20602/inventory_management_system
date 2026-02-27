<?php
/**
 * AIController
 * AI-powered features: recommendations, book summaries, reading insights, overdue risk.
 */

class AIController {

    private PDO $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    // -----------------------------------------------------------------------
    // Personalised book recommendations
    // -----------------------------------------------------------------------
    public function recommendations(): string {
        Auth::requireLogin();

        $userId = (int)$_SESSION['user_id'];

        // Collect reading history
        $stmt = $this->db->prepare(
            "SELECT b.title, b.author, g.name AS genre, b.tags
             FROM checkouts c JOIN books b ON b.id = c.book_id
             LEFT JOIN genres g ON g.id = b.genre_id
             WHERE c.user_id = :uid ORDER BY c.checkout_date DESC LIMIT 15"
        );
        $stmt->execute([':uid' => $userId]);
        $history = $stmt->fetchAll();

        // Collect all available books (excluding already borrowed)
        $allStmt = $this->db->prepare(
            "SELECT b.title, b.author, b.description, g.name AS genre, b.tags, b.available_copies
             FROM books b LEFT JOIN genres g ON g.id = b.genre_id
             WHERE b.available_copies > 0
             AND b.id NOT IN (
                 SELECT book_id FROM checkouts WHERE user_id = :uid AND status = 'active'
             )
             LIMIT 40"
        );
        $allStmt->execute([':uid' => $userId]);
        $available = $allStmt->fetchAll();

        $historyText = empty($history)
            ? "No reading history yet."
            : implode("\n", array_map(fn($b) => "- \"{$b['title']}\" by {$b['author']} [{$b['genre']}]", $history));

        $availText = implode("\n", array_map(
            fn($b) => "- \"{$b['title']}\" by {$b['author']} [{$b['genre']}]: {$b['description']}",
            $available
        ));

        $prompt = <<<TXT
You are a librarian AI assistant. Based on the member's reading history, recommend 5 books from the available catalog.

READING HISTORY:
{$historyText}

AVAILABLE BOOKS:
{$availText}

Return ONLY a JSON array of exactly 5 objects like:
[{"title":"...","author":"...","reason":"one sentence why this is recommended"}]
TXT;

        $result = $this->callGroq($prompt, 0.7, 600);

        // Try to extract JSON from the response
        $json = $this->extractJson($result);
        $recs = json_decode($json, true);

        if (!is_array($recs)) {
            return json_encode(['success' => true, 'data' => [], 'raw' => $result]);
        }

        return json_encode(['success' => true, 'data' => $recs]);
    }

    // -----------------------------------------------------------------------
    // Generate / enhance book description
    // -----------------------------------------------------------------------
    public function generateSummary(array $data): string {
        Auth::requireRole(['admin', 'librarian']);

        if (empty($data['title']) || empty($data['author'])) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'Title and author required.']);
        }

        $prompt = "Write a compelling 3-sentence library catalog description for the book \"{$data['title']}\" by {$data['author']}. Be informative and engaging. Return only the description text.";

        $summary = $this->callGroq($prompt, 0.8, 200);
        return json_encode(['success' => true, 'summary' => trim($summary)]);
    }

    // -----------------------------------------------------------------------
    // Reading analytics insight
    // -----------------------------------------------------------------------
    public function readingInsights(): string {
        Auth::requireRole(['admin', 'librarian']);

        $stmt = $this->db->query(
            "SELECT g.name AS genre, COUNT(c.id) AS total,
                    SUM(CASE WHEN c.status='overdue' OR (c.status='active' AND c.due_date < CURDATE()) THEN 1 ELSE 0 END) AS overdue
             FROM checkouts c JOIN books b ON b.id = c.book_id LEFT JOIN genres g ON g.id = b.genre_id
             WHERE c.checkout_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
             GROUP BY g.id ORDER BY total DESC"
        );
        $genreStats = $stmt->fetchAll();

        $stmt2 = $this->db->query(
            "SELECT DATE_FORMAT(checkout_date,'%Y-%m') AS month, COUNT(*) AS count
             FROM checkouts WHERE checkout_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
             GROUP BY month ORDER BY month"
        );
        $monthly = $stmt2->fetchAll();

        $prompt = "You are a library analytics AI. Given the following library circulation data (last 6 months), provide 3 actionable insights for the librarian in bullet points. Keep it concise.

Genre checkouts: " . json_encode($genreStats) . "
Monthly trend: " . json_encode($monthly) . "

Return plain text with 3 bullet points starting with '•'.";

        $insight = $this->callGroq($prompt, 0.6, 300);

        return json_encode([
            'success'      => true,
            'insight'      => trim($insight),
            'genre_stats'  => $genreStats,
            'monthly'      => $monthly,
        ]);
    }

    // -----------------------------------------------------------------------
    // Overdue risk prediction for active checkouts
    // -----------------------------------------------------------------------
    public function overdueRisk(): string {
        Auth::requireRole(['admin', 'librarian']);

        $stmt = $this->db->query(
            "SELECT c.id, c.due_date, b.title, b.genre_id,
                    u.full_name AS member_name, u.membership_no,
                    DATEDIFF(c.due_date, CURDATE()) AS days_remaining,
                    (SELECT COUNT(*) FROM checkouts c2 WHERE c2.user_id = c.user_id AND c2.status = 'overdue') AS past_overdue
             FROM checkouts c JOIN books b ON b.id = c.book_id JOIN users u ON u.id = c.user_id
             WHERE c.status = 'active' ORDER BY c.due_date LIMIT 30"
        );
        $active = $stmt->fetchAll();

        if (empty($active)) {
            return json_encode(['success' => true, 'data' => [], 'insight' => 'No active checkouts to analyze.']);
        }

        $prompt = "You are a library AI. Assess each active checkout for overdue risk (high/medium/low) and give a brief reason. Return ONLY a JSON array like:
[{\"id\": 1, \"risk\": \"high\", \"reason\": \"...\"}]

Data: " . json_encode($active);

        $result = $this->callGroq($prompt, 0.3, 800);
        $risks   = json_decode($this->extractJson($result), true) ?? [];
        $riskMap = [];
        foreach ($risks as $r) { $riskMap[$r['id']] = $r; }

        foreach ($active as &$checkout) {
            $checkout['risk']   = $riskMap[$checkout['id']]['risk']   ?? 'medium';
            $checkout['reason'] = $riskMap[$checkout['id']]['reason'] ?? '';
        }

        return json_encode(['success' => true, 'data' => $active]);
    }

    // -----------------------------------------------------------------------
    // Chat with Library AI Assistant
    // -----------------------------------------------------------------------
    public function chat(array $data): string {
        Auth::requireLogin();

        if (empty($data['message'])) {
            http_response_code(400);
            return json_encode(['success' => false, 'error' => 'Message is required.']);
        }

        // Provide some library context
        $totalBooks = $this->db->query("SELECT COUNT(*) FROM books")->fetchColumn();
        $available  = $this->db->query("SELECT SUM(available_copies) FROM books")->fetchColumn();

        $systemPrompt = "You are a helpful library assistant for Aspire Library Management System. You help members find books, understand library policies, and answer general questions. The library has {$totalBooks} books with {$available} currently available. Loan period is 14 days. Fine is \$0.50 per overdue day. Members can borrow up to 5 books at a time. Keep answers concise.";

        $result = $this->callGroq($data['message'], 0.7, 400, $systemPrompt);
        return json_encode(['success' => true, 'reply' => trim($result)]);
    }

    // -----------------------------------------------------------------------
    // Call Groq API
    // -----------------------------------------------------------------------
    private function callGroq(string $userMessage, float $temp = 0.7, int $maxTokens = 400, string $system = ''): string {
        $messages = [];
        if ($system) {
            $messages[] = ['role' => 'system', 'content' => $system];
        }
        $messages[] = ['role' => 'user', 'content' => $userMessage];

        $payload = json_encode([
            'model'       => AI_MODEL,
            'messages'    => $messages,
            'temperature' => $temp,
            'max_tokens'  => $maxTokens,
        ]);

        $ch = curl_init(AI_API_URL);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST           => true,
            CURLOPT_POSTFIELDS     => $payload,
            CURLOPT_TIMEOUT        => AI_TIMEOUT,
            CURLOPT_HTTPHEADER     => [
                'Content-Type: application/json',
                'Authorization: Bearer ' . GROQ_API_KEY,
            ],
        ]);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if (!$response || $httpCode !== 200) {
            return "AI service unavailable (HTTP $httpCode).";
        }

        $decoded = json_decode($response, true);
        return $decoded['choices'][0]['message']['content'] ?? 'No response from AI.';
    }

    private function extractJson(string $text): string {
        // Try to find a JSON array or object in the text
        if (preg_match('/(\[.*\]|\{.*\})/s', $text, $m)) {
            return $m[1];
        }
        return $text;
    }
}
