import React from 'react';
import {
    Modal,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ActivityIndicator,
    StyleSheet
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/Colors';

interface RequestMedicineModalProps {
    isVisible: boolean;
    onClose: () => void;
    medicineName: string;
    onChangeMedicineName: (text: string) => void;
    dosage: string;
    onChangeDosage: (text: string) => void;
    onSubmit: () => void;
    isSubmitting: boolean;
}

const RequestMedicineModal: React.FC<RequestMedicineModalProps> = ({
    isVisible,
    onClose,
    medicineName,
    onChangeMedicineName,
    dosage,
    onChangeDosage,
    onSubmit,
    isSubmitting
}) => {
    return (
        <Modal
            visible={isVisible}
            transparent={true}
            animationType="fade"
            onRequestClose={onClose}
        >
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <View style={styles.modalHeaderRow}>
                        <Text style={styles.modalHeaderTitle}>Request Medicine</Text>
                        <TouchableOpacity onPress={onClose}>
                            <Ionicons name="close" size={24} color="#666" />
                        </TouchableOpacity>
                    </View>
                    
                    <Text style={styles.modalLabel}>Medicine Name *</Text>
                    <TextInput
                        style={styles.modalInput}
                        value={medicineName}
                        onChangeText={onChangeMedicineName}
                        placeholder="Enter medicine name"
                        placeholderTextColor="#aaa"
                    />
                    
                    <Text style={styles.modalLabel}>Dosage / Additional Info (Optional)</Text>
                    <TextInput
                        style={[styles.modalInput, { height: 80, textAlignVertical: 'top' }]}
                        value={dosage}
                        onChangeText={onChangeDosage}
                        placeholder="E.g., 500mg tablets, syrup..."
                        placeholderTextColor="#aaa"
                        multiline={true}
                    />
                    
                    <TouchableOpacity 
                        style={[styles.submitRequestButton, isSubmitting && { opacity: 0.7 }]}
                        onPress={onSubmit}
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? (
                            <ActivityIndicator color="#fff" size="small" />
                        ) : (
                            <Text style={styles.submitRequestText}>Submit Request</Text>
                        )}
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20
    },
    modalContent: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 20,
        width: '100%',
        maxWidth: 400,
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
    },
    modalHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20
    },
    modalHeaderTitle: {
        fontFamily: 'sora',
        fontSize: 18,
        fontWeight: '600',
        color: '#333'
    },
    modalLabel: {
        fontFamily: 'sora',
        fontSize: 14,
        color: '#555',
        marginBottom: 8
    },
    modalInput: {
        borderWidth: 1,
        borderColor: '#e0e0e0',
        borderRadius: 8,
        padding: 12,
        fontSize: 15,
        fontFamily: 'sora_light',
        backgroundColor: '#f9f9f9',
        marginBottom: 16
    },
    submitRequestButton: {
        backgroundColor: Colors.light.primary,
        paddingVertical: 14,
        borderRadius: 8,
        alignItems: 'center',
        marginTop: 10
    },
    submitRequestText: {
        fontFamily: 'sora',
        fontSize: 16,
        color: '#fff',
        fontWeight: '600'
    }
});

export default RequestMedicineModal;
