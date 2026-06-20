import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../services/firebase';

/**
 * Sends a real-time notification to the QuickMeds Admin Portal.
 * @param type 'Order' | 'Prescription' | 'Complaint' | 'SOS'
 * @param title Short title of the alert
 * @param message Description of the event
 * @param referenceId ID of the related document (e.g. orderId)
 * @param route Path in the admin portal to route to (e.g. '/dashboard/orders')
 */
export const sendAdminNotification = async (
    type: 'Order' | 'Prescription' | 'Complaint' | 'SOS',
    title: string,
    message: string,
    referenceId: string,
    route: string
) => {
    try {
        await addDoc(collection(db, 'admin_notifications'), {
            type,
            title,
            message,
            referenceId,
            route,
            isRead: false,
            createdAt: serverTimestamp()
        });
    } catch (error) {
        console.error('Error sending admin notification:', error);
    }
};
