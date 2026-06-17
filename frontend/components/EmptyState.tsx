import React from 'react';
import { View, Text, StyleSheet, Dimensions, Platform } from 'react-native';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const scale = SCREEN_WIDTH / 375;
const normalize = (size: number) => {
    const newSize = size * scale;
    return Math.round(Platform.OS === 'ios' ? newSize : newSize * 1.0);
};

const spacing = {
    xs: normalize(4),
    sm: normalize(8),
    md: normalize(16),
    lg: normalize(24),
    xl: normalize(32)
};

interface EmptyStateProps {
    icon?: 'work' | 'notifications' | 'prescriptions' | 'cart' | 'bookmark';
    title?: string;
    subtitle?: string;
    iconColor?: string;
}

const EmptyState: React.FC<EmptyStateProps> = ({
    icon = 'work',
    title = 'Nothing here yet',
    subtitle = 'Stay tuned for updates',
    iconColor = '#1D9C93'
}) => {
    const getIcon = () => {
        switch (icon) {
            case 'work':
                return <MaterialCommunityIcons name="hammer-wrench" size={normalize(64)} color={iconColor} />;
            case 'notifications':
                return <MaterialIcons name="notifications-none" size={normalize(64)} color={iconColor} />;
            case 'prescriptions':
                return <MaterialCommunityIcons name="file-document-outline" size={normalize(64)} color={iconColor} />;
            case 'cart':
                return <MaterialCommunityIcons name="cart-outline" size={normalize(64)} color={iconColor} />;
            case 'bookmark':
                return <MaterialCommunityIcons name="bookmark-outline" size={normalize(64)} color={iconColor} />;
            default:
                return <MaterialIcons name="info-outline" size={normalize(64)} color={iconColor} />;
        }
    };

    return (
        <View style={styles.container}>
            <View style={styles.iconCircle}>
                {getIcon()}
            </View>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        marginTop: Platform.OS === 'android' ? -normalize(50) : 0,
    },
    iconCircle: {
        width: normalize(120),
        height: normalize(120),
        borderRadius: normalize(60),
        backgroundColor: '#E8F7F5',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: spacing.lg,
    },
    title: {
        fontSize: normalize(20),
        fontWeight: Platform.OS === 'android' ? '500' : '600',
        color: '#333',
        marginBottom: spacing.xs,
        textAlign: 'center',
    },
    subtitle: {
        fontSize: normalize(15),
        color: '#6B7280',
        textAlign: 'center',
        lineHeight: normalize(22),
        fontWeight: 'normal',
    }
});

export default EmptyState;
