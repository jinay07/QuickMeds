export const PROCESSING_BUFFER_MIN = 3; // Store packing etc.
export const VARIANCE_BUFFER_MIN = 5; // Window size

/**
 * Formats a date object to a 12-hour time string (e.g. "2:30 PM")
 */
export const formatTime = (date: Date): string => {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
};

/**
 * Calculates a realistic delivery window based on travel duration.
 * Formula:
 * Start = Now + Processing (3m) + TravelTime
 * End = Start + Variance (5m)
 * 
 * @param travelDurationMinutes - Estimated travel time in minutes
 * @returns Object containing formatted start/end times and raw timestamps
 */
export const calculateDeliveryWindow = (travelDurationMinutes: number) => {
    const now = new Date();

    // Earliest Delivery = Current Time + Processing + Travel
    const minTime = new Date(now.getTime() + (PROCESSING_BUFFER_MIN + travelDurationMinutes) * 60000);

    // Latest Delivery = Earliest + Variance
    const maxTime = new Date(minTime.getTime() + VARIANCE_BUFFER_MIN * 60000);

    return {
        minTime,
        maxTime,
        formatted: `${formatTime(minTime)} - ${formatTime(maxTime)} (${travelDurationMinutes} mins)`
    };
};

/**
 * Calculates travel duration based on distance and average speed (30km/h common for delivery bikes).
 * @param distanceKm 
 * @param speedKmH 
 * @returns minutes
 */
export const calculateTravelDuration = (distanceKm: number, speedKmH: number = 30): number => {
    if (!distanceKm || distanceKm < 0) return 15; // Fallback default
    const hours = distanceKm / speedKmH;
    return Math.ceil(hours * 60);
};
