<?php
/**
 * AI Configuration
 * Aspire Library Management System
 *
 * Uses Groq API (OpenAI-compatible) with llama-3.3-70b-versatile
 * Set GROQ_API_KEY as environment variable for production.
 */

define('GROQ_API_KEY',  getenv('GROQ_API_KEY') ?: '');
define('AI_MODEL',      'llama-3.3-70b-versatile');
define('AI_API_URL',    'https://api.groq.com/openai/v1/chat/completions');
define('AI_TIMEOUT',    30);  // seconds
define('FINE_PER_DAY',  0.50); // USD per overdue day
