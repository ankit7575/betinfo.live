// utils/sendWhatsApp.js
const axios = require('axios');

/**
 * Send a WhatsApp text message via DigiReach.
 *
 * @param {string} rawNumber    The E.164 number, e.g. "919876543210"
 * @param {string} message      The text message to send
 * @param {string} instanceId   DigiReach instance ID
 * @param {string} accessToken  DigiReach access token
 */
async function sendWhatsApp(rawNumber, message, instanceId, accessToken) {
  if (!instanceId || !accessToken) {
    throw new Error('Missing DigiReach instanceId or accessToken');
  }

  // Strip non-digits
  const fullNumber = rawNumber.replace(/\D/g, '');
  if (!/^\d{8,15}$/.test(fullNumber)) {
    throw new Error(`Invalid WhatsApp number: "${fullNumber}"`);
  }

  const payload = {
    number:       fullNumber,
    type:         'text',
    message,
    instance_id:  instanceId,
    access_token: accessToken
  };

  console.debug('[sendWhatsApp] payload:', payload);
  const { data } = await axios.post(
    'https://digireach.org/api/send',
    payload,
    { headers: { 'Content-Type': 'application/json' } }
  );
  console.debug('[sendWhatsApp] response:', data);

  if (data.status === 'error') {
    throw new Error(`DigiReach error: ${data.message || 'unknown'}`);
  }
  return data;
}

module.exports = { sendWhatsApp };
