import React from 'react';
import { View, StyleSheet, Dimensions, Platform } from 'react-native';
import SkeletonLoader from './SkeletonLoader';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const scale = SCREEN_WIDTH / 375;
const normalize = (size: number) => {
    const newSize = size * scale;
    return Math.round(Platform.OS === 'ios' ? newSize : newSize * 1.0);
};

export const ProductCardSkeleton = () => {
    return (
        <View style={styles.productCard}>
            <SkeletonLoader width="100%" height={normalize(140)} borderRadius={normalize(8)} />
            <View style={styles.productInfo}>
                <SkeletonLoader width="80%" height={normalize(16)} style={{ marginTop: normalize(8) }} />
                <SkeletonLoader width="60%" height={normalize(14)} style={{ marginTop: normalize(6) }} />
                <SkeletonLoader width="40%" height={normalize(18)} style={{ marginTop: normalize(8) }} />
            </View>
        </View>
    );
};

export const ProductListSkeleton = ({ count = 4 }: { count?: number }) => {
    return (
        <View style={styles.listContainer}>
            {Array.from({ length: count }).map((_, index) => (
                <ProductCardSkeleton key={index} />
            ))}
        </View>
    );
};

export const OrderCardSkeleton = () => {
    return (
        <View style={styles.orderCard}>
            <View style={styles.orderHeader}>
                <SkeletonLoader width="40%" height={normalize(14)} />
                <SkeletonLoader width="30%" height={normalize(14)} />
            </View>
            <SkeletonLoader width="70%" height={normalize(18)} style={{ marginTop: normalize(12) }} />
            <SkeletonLoader width="50%" height={normalize(14)} style={{ marginTop: normalize(8) }} />
            <View style={styles.orderFooter}>
                <SkeletonLoader width="35%" height={normalize(16)} />
                <SkeletonLoader width={normalize(80)} height={normalize(32)} borderRadius={normalize(6)} />
            </View>
        </View>
    );
};

export const CategorySkeleton = () => {
    return (
        <View style={styles.category}>
            <SkeletonLoader width={normalize(70)} height={normalize(70)} borderRadius={normalize(10)} />
            <SkeletonLoader width={normalize(60)} height={normalize(12)} style={{ marginTop: normalize(8) }} />
        </View>
    );
};

export const CategoryListSkeleton = ({ count = 8 }: { count?: number }) => {
    return (
        <View style={styles.categoryList}>
            {Array.from({ length: count }).map((_, index) => (
                <CategorySkeleton key={index} />
            ))}
        </View>
    );
};

export const BannerSkeleton = () => {
    return (
        <View style={styles.bannerContainer}>
            <SkeletonLoader
                width={SCREEN_WIDTH * 0.9}
                height={normalize(200)}
                borderRadius={normalize(15)}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    productCard: {
        width: normalize(160),
        marginRight: normalize(15),
        backgroundColor: '#fff',
        borderRadius: normalize(8),
        overflow: 'hidden',
    },
    productInfo: {
        padding: normalize(8),
    },
    listContainer: {
        flexDirection: 'row',
        paddingHorizontal: normalize(10),
    },
    orderCard: {
        backgroundColor: '#fff',
        padding: normalize(16),
        marginHorizontal: normalize(16),
        marginBottom: normalize(12),
        borderRadius: normalize(8),
        borderWidth: 1,
        borderColor: '#e0e0e0',
    },
    orderHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    orderFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: normalize(12),
    },
    category: {
        alignItems: 'center',
        width: normalize(80),
    },
    categoryList: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-around',
        padding: normalize(10),
        gap: normalize(10),
    },
    bannerContainer: {
        alignItems: 'center',
        marginVertical: normalize(10),
    },
});
