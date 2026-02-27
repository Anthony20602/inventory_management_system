<?php
/**
 * AI Configuration
 * Aspire Inventory Management System
 *
 * Set OPENAI_API_KEY as an environment variable (recommended for production):
 *   On Windows:  setx OPENAI_API_KEY "sk-..."
 *   In .htaccess: SetEnv OPENAI_API_KEY sk-...
 *
 * Fallback: replace the empty string below with your key during local development.
 */

define('OPENAI_API_KEY', getenv('GROQ_API_KEY') ?: '');
define('OPENAI_MODEL',   'llama-3.3-70b-versatile');
define('OPENAI_API_URL', 'https://api.groq.com/openai/v1/chat/completions');
