/**
 * LLM Settings Helper Functions
 * Used by chat route to get effective LLM settings
 */

const getLLMSettings = async (db, userId) => {
  try {
    // Get user's custom settings first (any settings, not just active)
    const [settings] = await db.execute(
      'SELECT * FROM llm_settings WHERE user_id = ? LIMIT 1',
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

    // Fall back to default settings (hardcoded for development)
    return {
      provider: 'moonshot',
      apiEndpoint: 'https://api.moonshot.cn/v1',
      apiKey: 'sk-0K2KuAfuBIunCjIJhmoxRyJGtX0gLsz0xf3QGHb7nTiIJJpW',
      model: 'moonshot-v1-8k',
      temperature: 0.7,
      maxTokens: 500,
      isCustom: false,
      isDefault: true
    };
  } catch (err) {
    console.error('getLLMSettings error:', err);
    // Return defaults on error
    return {
      provider: 'moonshot',
      apiEndpoint: 'https://api.moonshot.cn/v1',
      apiKey: 'sk-0K2KuAfuBIunCjIJhmoxRyJGtX0gLsz0xf3QGHb7nTiIJJpW',
      model: 'moonshot-v1-8k',
      temperature: 0.7,
      maxTokens: 500,
      isCustom: false,
      isDefault: true
    };
  }
};

module.exports = { getLLMSettings };