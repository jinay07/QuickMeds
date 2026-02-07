import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
    StyleSheet,
    View,
    StatusBar,
    TextInput,
    TouchableOpacity,
    FlatList,
    Text,
    ActivityIndicator,
    Platform,
    Pressable
} from 'react-native';
import { useNavigation, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { collection, getDocs, Firestore } from 'firebase/firestore';
import Fuse from 'fuse.js';
import { db } from '../../config/FirebaseConfig';
import ProductBlock2 from '../../components/ProductBlock2';
import BackButton from '../../components/BackButton';
import { Colors } from '../../constants/Colors';

// Define the product type to fix TypeScript errors
interface Product {
    id: string;
    name: string;
    company: string;
    category: string;
    description?: string;
    price?: number;
    [key: string]: any; // For other potential properties
}
const categoryColors: Record<string, string> = {
    "Sports Nutrition": "#FFD166",
    "Homeopathy Care": "#06D6A0",
    "Skin Care": "#EF476F",
    "Health Foods": "#26547C",
    "Fitness Supplements": "#BF14AA",
    "Diabetic Care": "#FFB300",
    "Ayurvedic Products": "#43AA8B",
    "Medicines": "#4D6CFA"
};

const Search: React.FC = () => {
    const navigation = useNavigation();
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [products, setProducts] = useState<Product[]>([]);
    const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [isMedicineNotFound, setIsMedicineNotFound] = useState<boolean>(false);
    const [searchedMedicine, setSearchedMedicine] = useState<string>('');
    const [isSearching, setIsSearching] = useState<boolean>(false);

    // Filter states
    const [activeCategory, setActiveCategory] = useState<string | null>(null);
    const [showFilters, setShowFilters] = useState<boolean>(false);

    const searchInputRef = useRef<TextInput>(null);
    const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // Fix: useLocalSearchParams returns Record<string, string | string[] | undefined>
    const params = useLocalSearchParams();
    let searchParam = '';
    if (params && typeof params.q === 'string') {
        searchParam = params.q;
    } else if (params && Array.isArray(params.q) && params.q.length > 0) {
        searchParam = params.q[0];
    }

    const categories: string[] = [
        "Sports Nutrition",
        "Homeopathy Care",
        "Skin Care",
        "Health Foods",
        "Fitness Supplements",
        "Diabetic Care",
        "Ayurvedic Products",
        "Medicines"
    ];

    useEffect(() => {
        // Only auto-focus on Android, not on iOS
        if (Platform.OS === 'android' && searchInputRef.current) {
            searchInputRef.current.focus();
        }
        fetchProducts();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        // Trigger search only when products are loaded and `q` exists
        if (!loading && products.length > 0 && searchParam) {
            handleSearch(searchParam);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loading, products, searchParam]);

    // Clean up timeout on unmount
    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current) {
                clearTimeout(searchTimeoutRef.current);
            }
        };
    }, []);

    const fetchProducts = async () => {
        setLoading(true);
        try {
            let allProducts: Product[] = [];

            for (const categoryName of categories) {
                // @ts-ignore
                const snapshot = await getDocs(collection(db as Firestore, 'products', 'categories', categoryName));
                snapshot.forEach((doc) => {
                    const data = doc.data();
                    allProducts.push({
                        id: doc.id,
                        name: data.name || '',
                        company: data.company || '',
                        category: data.category || categoryName,
                        ...data
                    } as Product);
                });
            }

            setProducts(allProducts);
            setFilteredProducts(allProducts);

        } catch (error) {
            // eslint-disable-next-line no-console
            console.error('Error fetching products:', error);
        } finally {
            setLoading(false);
        }
    };

    // Function to extract the base medicine name without variants, dosages, etc.
    const extractBaseMedicineName = (name: string): string => {
        // Remove common dosage patterns like "500mg" or "10 ml"
        const withoutDosage = name.replace(/\d+\s*(mg|ml|g|mcg|iu)/gi, "").trim();

        // Remove common suffixes like "tablet", "capsule", etc.
        const commonSuffixes = [
            "tablet", "tablets", "capsule", "capsules", "syrup", "injection",
            "cream", "ointment", "gel", "lotion", "solution", "drop", "drops"
        ];

        let result = withoutDosage;
        for (const suffix of commonSuffixes) {
            result = result.replace(new RegExp(`\\s*${suffix}\\s*$`, "i"), "");
        }

        // Remove any remaining trailing numbers or special characters
        return result.replace(/[\d\s\-]+$/, "").trim();
    };

    // Check if two medicine names are the same or variants of the same medicine
    const isSameMedicine = (medicineName1: string, medicineName2: string): boolean => {
        const base1 = extractBaseMedicineName(medicineName1.toLowerCase());
        const base2 = extractBaseMedicineName(medicineName2.toLowerCase());

        // Check if one is fully contained in the other or if they're very similar
        return base1 === base2 ||
            base1.includes(base2) ||
            base2.includes(base1) ||
            // Check for main medicine name match at the beginning
            (base1.length > 3 && base2.startsWith(base1)) ||
            (base2.length > 3 && base1.startsWith(base2));
    };

    // Debounced search function with immediate feedback for the first character
    const debouncedSearch = useCallback((query: string) => {
        // Clear any existing timeout
        if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current);
        }

        setSearchQuery(query);

        // For short inputs or empty string, perform the search immediately
        if (query.length <= 1) {
            handleSearch(query);
            return;
        }

        // Let the user know we're searching
        setIsSearching(true);

        // Set a small timeout to debounce the search (150ms is usually good for typing)
        searchTimeoutRef.current = setTimeout(() => {
            handleSearch(query);
            setIsSearching(false);
        }, 150);
    }, [products, activeCategory]);

    const handleSearch = (query: string) => {
        setIsMedicineNotFound(false);
        setSearchedMedicine('');

        if (query.trim() !== "") {
            const cleanQuery = query.trim().toLowerCase();
            setSearchedMedicine(cleanQuery);

            // Generic words that indicate this isn't a specific medicine search
            const genericWords = ["medicine", "tablet", "capsule", "drug", "healthcare", "supplement"];
            const isGenericSearch = genericWords.some(word => cleanQuery.includes(word));

            // If this looks like a specific medicine name (not a generic term), do exact matching
            if (cleanQuery.length >= 3 && !isGenericSearch) {
                // First try exact match
                const exactMatches = products.filter(product => {
                    const productName = product.name.toLowerCase();

                    // Check exact match or if product exactly contains the query
                    if (
                        productName === cleanQuery ||
                        productName.includes(` ${cleanQuery} `) ||
                        productName.startsWith(`${cleanQuery} `) ||
                        productName.endsWith(` ${cleanQuery}`)
                    ) {
                        return true;
                    }

                    // Check if they're variants of the same medicine
                    return isSameMedicine(productName, cleanQuery);
                });

                if (exactMatches.length > 0) {
                    // Found exact matches, only show these specific results
                    setFilteredProducts(exactMatches);
                } else {
                    // No exact matches found, set not found state
                    setIsMedicineNotFound(true);
                    setFilteredProducts([]);
                }
                return;
            }

            // For generic searches or very short queries, use fuzzy search with Fuse.js
            const options: Fuse.IFuseOptions<Product> = {
                keys: [
                    { name: 'name', weight: 2 },
                    { name: 'company', weight: 1 },
                    { name: 'category', weight: 0.8 },
                    { name: 'description', weight: 0.5 }
                ],
                threshold: 0.4,
                includeScore: true,
                minMatchCharLength: 1 // Reduced to 1 to match single characters as they type
            };

            // Apply active category filter if exists
            let searchableProducts = activeCategory
                ? products.filter(p => p.category === activeCategory)
                : products;

            const fuse = new Fuse(searchableProducts, options);
            const result = fuse.search(query);

            const searchResults = result
                .sort((a, b) => (a.score ?? 1) - (b.score ?? 1))
                .map(item => item.item);

            setFilteredProducts(searchResults);
        } else {
            // When search is cleared, apply category filter if active
            setFilteredProducts(
                activeCategory
                    ? products.filter(p => p.category === activeCategory)
                    : products
            );
        }
    };

    const handleCategoryFilter = (category: string) => {
        if (activeCategory === category) {
            setActiveCategory(null); // Toggle off
        } else {
            setActiveCategory(category);
        }

        // Apply the filter with a small delay to ensure state is updated
        setTimeout(() => {
            if (searchQuery.trim()) {
                handleSearch(searchQuery);
            } else {
                setFilteredProducts(
                    activeCategory === category
                        ? products
                        : products.filter(p => p.category === category)
                );
            }
        }, 10);
    };

    // Clear search and filters
    const handleClearSearch = () => {
        setSearchQuery('');
        setIsMedicineNotFound(false);
        setSearchedMedicine('');

        // Apply category filter if active
        setFilteredProducts(
            activeCategory
                ? products.filter(p => p.category === activeCategory)
                : products
        );
    };

    const toggleFilters = () => {
        setShowFilters(!showFilters);
    };

    // Fix: StatusBar.currentHeight is only available on Android, so handle accordingly
    const safeStatusBarHeight =
        Platform.OS === 'ios'
            ? 15 + 45 // iOS: just add padding, StatusBar.currentHeight is undefined
            : (StatusBar.currentHeight ? StatusBar.currentHeight + 15 : 15);

    return (
        <View style={{ flex: 1, backgroundColor: '#f8f8f8' }}>
            <StatusBar backgroundColor="#fff" barStyle="dark-content" />

            {/* Search header */}
            <View style={[styles.header, { paddingTop: safeStatusBarHeight }]}>
                <View style={styles.backButtonContainer}>
                    <BackButton customStyle={styles.backButton} />
                </View>

                <View style={styles.searchContainer}>
                    <TextInput
                        ref={searchInputRef}
                        style={styles.searchInput}
                        placeholder="Search medicines, healthcare..."
                        placeholderTextColor="#999"
                        value={searchQuery}
                        onChangeText={debouncedSearch}
                        autoCapitalize="none"
                        returnKeyType="search"
                    />

                    {searchQuery.length > 0 && (
                        <TouchableOpacity onPress={handleClearSearch} style={styles.clearButton}>
                            <Ionicons name="close-circle" size={20} color="#999" />
                        </TouchableOpacity>
                    )}
                </View>

                <TouchableOpacity onPress={toggleFilters} style={styles.filterButton}>
                    <Ionicons
                        name={showFilters ? "options" : "options-outline"}
                        size={24}
                        color={showFilters ? Colors.light.primary : "#555"}
                    />
                </TouchableOpacity>
            </View>

            {showFilters && (
                <View style={styles.filtersContainer}>
                    <View style={styles.filterHeader}>
                        <Text style={styles.filterTitle}>Categories:</Text>
                        {activeCategory && (
                            <TouchableOpacity
                                style={styles.clearAllFiltersButton}
                                onPress={() => {
                                    setActiveCategory(null);
                                    // When clearing filter, apply the current search query if exists
                                    // or show all products if no search query
                                    if (searchQuery.trim()) {
                                        handleSearch(searchQuery);
                                    } else {
                                        setFilteredProducts(products);
                                    }
                                }}
                            >
                                <Text style={styles.clearAllFiltersText}>Clear Filter</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                    <FlatList
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        data={categories}
                        keyExtractor={(item) => item}
                        renderItem={({ item }) => (
                            <Pressable
                                style={[
                                    styles.categoryChip,
                                    activeCategory === item && styles.activeChip,
                                    { backgroundColor: categoryColors[item] }
                                ]}
                                onPress={() => handleCategoryFilter(item)}
                            >
                                <Text style={styles.categoryText}>{item}</Text>
                            </Pressable>
                        )}
                        contentContainerStyle={styles.categoriesList}
                    />
                </View>
            )}

            <View style={styles.container}>
                {loading ? (
                    <ActivityIndicator size="large" color={Colors.light.primary} style={styles.loadingIndicator} />
                ) : (
                    <>
                        {isMedicineNotFound ? (
                            <View style={styles.notFoundContainer}>
                                <Ionicons name="medkit-outline" size={64} color="#e0e0e0" />
                                <Text style={styles.notFoundTitle} numberOfLines={2} ellipsizeMode="tail">
                                    {searchedMedicine} is not available
                                </Text>
                                <Text style={styles.notFoundMessage}>
                                    We couldn't find this specific medicine in our inventory.
                                </Text>
                                <TouchableOpacity style={styles.requestButton}>
                                    <Text style={styles.requestButtonText}>Request This Medicine</Text>
                                </TouchableOpacity>
                            </View>
                        ) : filteredProducts.length > 0 ? (
                            <>
                                <Text style={styles.resultsCount}>
                                    {filteredProducts.length} result{filteredProducts.length !== 1 ? 's' : ''}
                                    {activeCategory ? ` in ${activeCategory}` : ''}
                                </Text>
                                <FlatList
                                    data={filteredProducts}
                                    keyExtractor={(item) => item.id}
                                    renderItem={({ item }) => (
                                        <ProductBlock2 products={item} />
                                    )}
                                    showsVerticalScrollIndicator={false}
                                    contentContainerStyle={styles.productsList}
                                />
                            </>
                        ) : searchQuery.trim() ? (
                            <View style={styles.emptyStateContainer}>
                                <Ionicons name="search-outline" size={48} color="#aaa" />
                                <Text style={styles.emptyText}>No products found</Text>
                                <Text style={styles.emptySubText}>
                                    Try using different keywords or removing filters
                                </Text>
                                {activeCategory && (
                                    <TouchableOpacity
                                        style={styles.clearFiltersButton}
                                        onPress={() => {
                                            setActiveCategory(null);
                                            // When clearing filter, apply the current search query if exists
                                            // or show all products if no search query
                                            if (searchQuery.trim()) {
                                                handleSearch(searchQuery);
                                            } else {
                                                setFilteredProducts(products);
                                            }
                                        }}
                                    >
                                        <Text style={styles.clearFiltersText}>Clear category filter</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                        ) : (
                            <View style={styles.emptyStateContainer}>
                                <Ionicons name="search" size={48} color="#aaa" />
                                <Text style={styles.emptyText}>Search for products</Text>
                                <Text style={styles.emptySubText}>
                                    Type medicine name, generic name, or health condition
                                </Text>
                            </View>
                        )}
                    </>
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingBottom: 15,
        paddingHorizontal: 15,
        backgroundColor: '#ffffff',
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        position: 'relative', // Needed for absolute positioning of backButton
    },
    backButtonContainer: {
        width: 40,
        height: 40,
        justifyContent: 'center'
    },
    backButton: {
        marginRight: 10,
        marginTop: 5,
        padding: 0
    },
    searchContainer: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        position: 'relative',
        marginLeft: 0
    },
    searchInput: {
        fontFamily: 'sora',
        flex: 1,
        height: 40,
        borderColor: '#e0e0e0',
        borderWidth: 1,
        borderRadius: 8,
        paddingHorizontal: 10,
        marginHorizontal: 10,
        paddingRight: 35, // Space for clear button
        backgroundColor: '#f9f9f9',
        fontSize: Platform.OS === 'android' ? 10 : 16
    },
    clearButton: {
        position: 'absolute',
        right: 20
    },
    searchingIndicator: {
        position: 'absolute',
        right: 45,
        top: 10
    },
    filterButton: {
        padding: 8,
        borderRadius: 8,
        backgroundColor: '#f0f0f0'
    },
    filtersContainer: {
        backgroundColor: '#fff',
        paddingVertical: 12,
        paddingHorizontal: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#eaeaea'
    },
    filterHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10
    },
    filterTitle: {
        fontFamily: 'sora',
        fontSize: 16,
        color: '#333'
    },
    categoriesList: {
        paddingVertical: 5
    },
    categoryChip: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        marginRight: 10,
        marginBottom: 5
    },
    activeChip: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.2,
        shadowRadius: 1.5,
        elevation: 2
    },
    categoryText: {
        fontFamily: 'sora',
        fontSize: 14,
        color: '#fff'
    },
    container: {
        flex: 1,
        paddingHorizontal: 0, // Remove horizontal padding to allow ProductBlock2 to handle its own padding
    },
    loadingIndicator: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 30
    },
    resultsCount: {
        fontFamily: 'sora',
        fontSize: 13,
        color: '#555',
        marginTop: 12,
        marginBottom: 5,
        paddingLeft: 20, // Match the product content padding (15px padding + 15px internal padding)
    },
    productsList: {
        paddingBottom: 20,
        paddingHorizontal: 0, // Remove horizontal padding to let ProductBlock2 handle its own padding
    },
    emptyStateContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center'
    },
    emptyText: {
        fontFamily: 'sora',
        fontSize: 18,
        color: '#555',
        marginTop: 15
    },
    emptySubText: {
        fontFamily: 'sora_light',
        fontSize: 14,
        color: '#888',
        textAlign: 'center',
        marginTop: 8,
        paddingHorizontal: 40
    },
    clearFiltersButton: {
        marginTop: 16,
        paddingVertical: 8,
        paddingHorizontal: 16,
        backgroundColor: '#f0f0f0',
        borderRadius: 6
    },
    clearFiltersText: {
        fontFamily: 'sora',
        fontSize: 14,
        color: '#555'
    },
    notFoundContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 20
    },
    notFoundTitle: {
        fontFamily: 'sora',
        fontSize: 20,
        fontWeight: '600',
        color: '#333',
        marginTop: 20,
        marginBottom: 10,
        textAlign: 'center',
        width: '90%'
    },
    notFoundMessage: {
        fontFamily: 'sora_light',
        fontSize: 16,
        color: '#666',
        textAlign: 'center',
        marginBottom: 30
    },
    requestButton: {
        backgroundColor: Colors.light.primary,
        paddingVertical: 12,
        paddingHorizontal: 20,
        borderRadius: 8
    },
    requestButtonText: {
        fontFamily: 'sora',
        fontSize: 16,
        color: '#fff',
        textAlign: 'center'
    },
    clearAllFiltersButton: {
        backgroundColor: '#f0f0f0',
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 6
    },
    clearAllFiltersText: {
        fontFamily: 'sora',
        fontSize: 12,
        color: '#555'
    }
});

export default Search;