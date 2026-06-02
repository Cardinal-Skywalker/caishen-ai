/**
 * LLM Settings Helper Functions
 * Used by chat route to get effective LLM settings
 */

const getLLMSettings = async (db, userId) => {
  try {
    // Get user's custom settings first
    const [settings] = await db.execute(
      'SELECT * FROM llm_settings WHERE user_id = ? AND is_active = 1',
      [userId]
    );

    if (settings.length > 0) {
      const config = settings[0];
      return {
        provider: config.provider,
        apiEndpoint: config.api_endpoint,
        apiKey: config.api_key,
        model: config.model,
        temperature: parseFloat(config.temperature),
        maxTokens: config.max_tokens,
        isCustom: true
      };
    }

    // Fall back to default settings from env
    return {
      provider: process.env.LLM_PROVIDER || 'custom',
      apiEndpoint: process.env.LLM_API_ENDPOINT,
      apiKey: process.env.LLM_API_KEY,
      model: process.env.LLM_MODEL || 'deepseek-chat',
      temperature: parseFloat(process.env.LLM_TEMPERATURE) || 0.7,
      maxTokens: parseInt(process.env.LLM_MAX_TOKENS) || 500,
      isCustom: false
    };
  } catch (err) {
    console.error('getLLMSettings error:', err);
    // Return defaults on error
    return {
      provider: 'custom',
      apiEndpoint: process.env.LLM_API_ENDPOINT,
      apiKey: process.env.LLM_API_KEY,
      model: 'deepseek-chat',
      temperature: 0.7,
      maxTokens: 500,
      isCustom: false,
      isDefault: true
    };
  }
};

module.exports = { getLLMSettings };