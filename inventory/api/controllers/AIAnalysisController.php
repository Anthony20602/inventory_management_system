<?php
/**
 * AI Analysis Controller
 * Aspire Inventory Management System
 *
 * Provides AI-powered inventory health analysis by:
 *  1. Fetching live inventory data from MySQL
 *  2. Building a concise business-oriented prompt
 *  3. Calling the OpenAI Chat Completions API via cURL
 *  4. Generating deterministic restock recommendations server-side
 *  5. Returning a unified JSON response
 */

class AIAnalysisController {

    private $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    // -------------------------------------------------------------------------
    // Public entry point
    // -------------------------------------------------------------------------

    /**
     * Run the full AI analysis pipeline and echo a JSON response.
     */
    public function analyze() {
        try {
            $inventory = $this->fetchInventoryData();

            if (empty($inventory)) {
                echo json_encode([
                    'success'  => false,
                    'error'    => 'No inventory data found.',
                    'analysis' => null,
                ]);
                return;
            }

            $prompt          = $this->buildAIPrompt($inventory);
            $aiText          = $this->callOpenAI($prompt);
            $restockHints    = $this->generateRestockHints($inventory);

            echo json_encode([
                'success'                 => true,
                'analysis'                => $aiText,
                'restock_recommendations' => $restockHints,
                'timestamp'               => date('c'),   // ISO 8601
            ]);

        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode([
                'success' => false,
                'error'   => $e->getMessage(),
            ]);
        }
    }

    // -------------------------------------------------------------------------
    // Helper: fetchInventoryData()
    // -------------------------------------------------------------------------

    /**
     * Fetch every inventory item joined with its category name.
     *
     * @return array  Array of associative rows:
     *                [ name, quantity, status, category ]
     */
    private function fetchInventoryData() {
        $sql = "SELECT
                    i.name     AS name,
                    i.quantity AS quantity,
                    i.status   AS status,
                    c.name     AS category
                FROM inventory_items i
                JOIN categories c ON i.category_id = c.id
                ORDER BY i.quantity ASC";   // ascending so lowest stock comes first

        $stmt = $this->db->prepare($sql);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    // -------------------------------------------------------------------------
    // Helper: buildAIPrompt()
    // -------------------------------------------------------------------------

    /**
     * Convert raw inventory rows into a compact, business-oriented prompt.
     *
     * @param  array  $inventory  Output of fetchInventoryData()
     * @return string
     */
    private function buildAIPrompt(array $inventory) {
        // Summarise totals
        $totalItems    = count($inventory);
        $lowStockCount = 0;
        $outOfStock    = 0;

        $lines = [];
        foreach ($inventory as $item) {
            if ($item['status'] === 'lowStock')    $lowStockCount++;
            if ((int)$item['quantity'] === 0)      $outOfStock++;

            $lines[] = sprintf(
                '- %s | Category: %s | Qty: %d | Status: %s',
                $item['name'],
                $item['category'],
                (int)$item['quantity'],
                $item['status']
            );
        }

        $inventoryBlock = implode("\n", $lines);

        $prompt = <<<PROMPT
You are a professional inventory analyst. Analyse the following inventory data for a small business and provide a concise, actionable report.

=== INVENTORY SNAPSHOT ===
Total items: {$totalItems}
Low-stock items: {$lowStockCount}
Zero-quantity items: {$outOfStock}

Item details (sorted by quantity, lowest first):
{$inventoryBlock}

=== ANALYSIS REQUESTED ===
1. Overall inventory health (1–2 sentences).
2. Items that pose an immediate operational risk (out-of-stock or critically low).
3. Items with "lowStock" status that need urgent attention.
4. Any patterns or concerns worth flagging (e.g. a whole category running low).
5. Top 3–5 restocking priorities with a brief reason for each.

Keep the tone professional and concise. Use plain text — no markdown headers or bullet symbols.
PROMPT;

        return $prompt;
    }

    // -------------------------------------------------------------------------
    // Helper: callOpenAI()
    // -------------------------------------------------------------------------

    /**
     * Send the prompt to the OpenAI Chat Completions API and return the reply text.
     *
     * @param  string $prompt
     * @return string  The AI-generated analysis text.
     * @throws Exception on cURL or API errors.
     */
    private function callOpenAI(string $prompt) {
        $apiKey = OPENAI_API_KEY;

        if (empty($apiKey) || $apiKey === 'YOUR_OPENAI_API_KEY_HERE') {
            throw new Exception(
                'OpenAI API key is not configured. ' .
                'Set the OPENAI_API_KEY environment variable or update api/config/ai_config.php.'
            );
        }

        $payload = json_encode([
            'model'       => OPENAI_MODEL,
            'messages'    => [
                [
                    'role'    => 'system',
                    'content' => 'You are a helpful inventory management assistant for a small business.',
                ],
                [
                    'role'    => 'user',
                    'content' => $prompt,
                ],
            ],
            'max_tokens'  => 600,
            'temperature' => 0.4,    // slightly creative but mostly factual
        ]);

        $ch = curl_init(OPENAI_API_URL);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST           => true,
            CURLOPT_POSTFIELDS     => $payload,
            CURLOPT_HTTPHEADER     => [
                'Content-Type: application/json',
                'Authorization: Bearer ' . $apiKey,
            ],
            CURLOPT_TIMEOUT        => 30,
        ]);

        $response = curl_exec($ch);
        $httpCode  = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlError = curl_error($ch);
        curl_close($ch);

        // cURL-level failure
        if ($response === false) {
            throw new Exception('cURL request to OpenAI failed: ' . $curlError);
        }

        $decoded = json_decode($response, true);

        // HTTP-level failure
        if ($httpCode !== 200) {
            $apiMessage = $decoded['error']['message'] ?? 'Unknown API error';
            throw new Exception("OpenAI API error (HTTP {$httpCode}): {$apiMessage}");
        }

        // Parse the assistant reply
        $text = $decoded['choices'][0]['message']['content'] ?? null;
        if ($text === null) {
            throw new Exception('Unexpected OpenAI response structure — no content found.');
        }

        return trim($text);
    }

    // -------------------------------------------------------------------------
    // Helper: generateRestockHints()
    // -------------------------------------------------------------------------

    /**
     * Produce a deterministic list of restock recommendations without AI.
     *
     * Priority rules (applied in order):
     *  1. quantity === 0 AND status !== 'discontinued'  → "Out of stock"
     *  2. status === 'lowStock'                          → "Low stock level"
     *  3. quantity <= 5  AND status === 'inStock'        → "Very low quantity"
     *
     * Results are sorted by quantity ascending (most urgent first).
     *
     * @param  array $inventory  Output of fetchInventoryData()
     * @return array  Array of [ 'name' => ..., 'reason' => ... ]
     */
    private function generateRestockHints(array $inventory) {
        $recommendations = [];

        foreach ($inventory as $item) {
            $qty    = (int)$item['quantity'];
            $status = $item['status'];
            $name   = $item['name'];

            if ($qty === 0 && $status !== 'discontinued') {
                $recommendations[] = [
                    'name'     => $name,
                    'quantity' => $qty,
                    'reason'   => 'Out of stock — immediate reorder required',
                ];
                continue;
            }

            if ($status === 'lowStock') {
                $recommendations[] = [
                    'name'     => $name,
                    'quantity' => $qty,
                    'reason'   => 'Flagged as low stock — reorder soon',
                ];
                continue;
            }

            if ($qty <= 5 && $status === 'inStock') {
                $recommendations[] = [
                    'name'     => $name,
                    'quantity' => $qty,
                    'reason'   => 'Very low quantity despite inStock status',
                ];
            }
        }

        // Sort by quantity ascending (lowest first = highest urgency)
        usort($recommendations, function ($a, $b) {
            return $a['quantity'] <=> $b['quantity'];
        });

        // Strip the internal sort key before returning
        return array_map(function ($item) {
            return ['name' => $item['name'], 'reason' => $item['reason']];
        }, $recommendations);
    }
}
