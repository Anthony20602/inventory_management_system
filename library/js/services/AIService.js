/**
 * AIService
 * AI feature API calls.
 */
export class AIService {

    static async getRecommendations() {
        const res = await fetch('api/index.php?action=ai_recommendations');
        return res.json();
    }

    static async generateSummary(title, author) {
        const res = await fetch('api/index.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'ai_summary', title, author }),
        });
        return res.json();
    }

    static async getInsights() {
        const res = await fetch('api/index.php?action=ai_insights');
        return res.json();
    }

    static async getOverdueRisk() {
        const res = await fetch('api/index.php?action=ai_overdue_risk');
        return res.json();
    }

    static async chat(message) {
        const res = await fetch('api/index.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'ai_chat', message }),
        });
        return res.json();
    }
}
