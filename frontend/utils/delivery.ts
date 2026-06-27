export const PROCESSING_BUFFER_MIN = 3; // Store packing etc.
export const VARIANCE_BUFFER_MIN = 5; // Window size

/**
 * Formats a date object to a 12-hour time string (e.g. "2:30 PM")
 */
export const formatTime = (date: Date): string => {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
};

/**
 * Calculates a realistic delivery window based on total duration.
 * Formula:
 * Start = Now + TotalMinutes
 * End = Start + Variance (5m)
 * 
 * @param totalMinutes - Estimated total time from now until delivery in minutes
 * @returns Object containing formatted start/end times and raw timestamps
 */
export const calculateDeliveryWindow = (totalMinutes: number) => {
    const now = new Date();

    // Earliest Delivery = Current Time + Total Minutes
    const minTime = new Date(now.getTime() + totalMinutes * 60000);

    // Latest Delivery = Earliest + Variance
    const maxTime = new Date(minTime.getTime() + VARIANCE_BUFFER_MIN * 60000);

    return {
        minTime,
        maxTime,
        formatted: `${formatTime(minTime)} - ${formatTime(maxTime)} (${totalMinutes} mins)`
    };
};

/**
 * Calculates total delivery duration using a dynamic Q-commerce style formula (like Swiggy/Zepto).
 * Formula: Prep time (3 mins) + Travel time (4 mins per km) + Traffic Buffer (2 mins)
 * @param distanceKm 
 * @param speedKmH - retained for backwards compatibility but not strictly used in this formula
 * @returns total minutes
 */
export const calculateTravelDuration = (distanceKm: number, speedKmH: number = 30): number => {
    if (!distanceKm || distanceKm < 0) return 15; // Fallback default
    
    const PREP_TIME = 3; // Pharmacy packing time
    const TRAFFIC_BUFFER = 2; // Buffer for assignment/traffic
    const travelTime = Math.ceil(distanceKm * 4); // 4 mins per km
    
    const calcMins = PREP_TIME + travelTime + TRAFFIC_BUFFER;
    return calcMins;
};
