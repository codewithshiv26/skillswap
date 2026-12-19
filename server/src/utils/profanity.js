const PROFANITY_PATTERN =
  /\b(fuck(?:ing|ed|er)?|shit(?:ty)?|bitch(?:es)?|asshole(?:s)?|bastard(?:s)?|slut(?:s)?|whore(?:s)?|dick(?:s)?|cunt(?:s)?|motherfucker(?:s)?)\b/gi;

function maskWord(word) {
  if (word.length <= 1) {
    return '*';
  }
  return word[0] + '*'.repeat(word.length - 1);
}

function maskProfanity(text) {
  if (typeof text !== 'string') {
    return '';
  }
  return text.replace(PROFANITY_PATTERN, (match) => maskWord(match));
}

module.exports = { maskProfanity };
