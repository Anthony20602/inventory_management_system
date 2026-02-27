/**
 * AIService
 * Calls the backend ai_analysis endpoint and returns structured results.
 */
export class AIService {
    constructor() {
        this.apiBase = 'api/index.php';
    }

    /**
     * Fetch AI analysis from the server.
     * @returns {Promise<{analysis: string, restock_recommendations: Array, timestamp: string}>}
     */
    async analyze() {
        const response = await fetch(`${this.apiBase}?action=ai_analysis`);

        const data = await response.json();

        if (!data.success) {
            throw new Error(data.error || 'AI analysis failed.');
        }

        return data;
    }
}
