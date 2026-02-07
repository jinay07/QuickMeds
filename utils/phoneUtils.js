/**
 * Utility functions for phone number formatting and validation
 */

/**
 * Formats a phone number with country code
 * @param {string} number - The phone number to format
 * @returns {string} - The formatted phone number
 */
export const formatPhoneNumber = (number) => {
  // Remove any non-digit characters except '+'
  let formatted = number.replace(/[^\d+]/g, '');
  
  // Ensure it starts with '+'
  if (!formatted.startsWith('+')) {
    formatted = '+' + formatted;
  }
  
  return formatted;
};

/**
 * Validates a phone number
 * @param {string} number - The phone number to validate
 * @returns {boolean} - Whether the phone number is valid
 */
export const isPhoneNumberValid = (number) => {
  // Basic check for valid input
  if (!number || number.length < 6) {
    return false;
  }
  
  // Check if the number contains only digits, '+', '-', '(', ')', and spaces
  if (!/^[0-9+\-() ]+$/.test(number)) {
    return false;
  }
  
  // For more comprehensive validation, consider adding country-specific rules
  // or using a library like libphonenumber-js
  
  return true;
};

/**
 * Formats time in seconds to MM:SS format
 * @param {number} seconds - Time in seconds
 * @returns {string} - Formatted time string
 */
export const formatTime = (seconds) => {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
}; 