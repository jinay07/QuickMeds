import React, { useState, useRef, useEffect } from 'react';
import { View, FlatList, Dimensions, StyleSheet, Platform } from 'react-native';
import { Image } from 'expo-image';
import { Colors } from '../constants/Colors';
import { db } from '../services/firebase';
import { getDocs } from 'firebase/firestore';
import { collection } from 'firebase/firestore';

const PromotionalSlider = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef(null);
  const { width } = Dimensions.get('window');

  // Load data
  const [sliderList, setSliderList] = useState([]);
  useEffect(() => {
    getSliders();
  }, []);

  const getSliders = async () => {
    const snapshot = await getDocs(collection(db, 'Sliders'));
    const sliders = snapshot.docs.map(doc => doc.data());
    setSliderList(sliders);
  };

  // Auto-scroll logic
  useEffect(() => {
    if (sliderList.length === 0) return;// Skip if no items to display

    const interval = setInterval(() => {
      let nextIndex = activeIndex + 1;
      if (nextIndex >= sliderList.length) {
        nextIndex = 0; // Loop back to the first banner
      };
      flatListRef.current.scrollToIndex({ index: nextIndex, animated: true });
      setActiveIndex(nextIndex);
    }, 3000); // Change banner every 3 seconds

    return () => clearInterval(interval); // Cleanup on unmount
  }, [activeIndex, sliderList]);

  const handleMomentumScrollEnd = (event) => {
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(contentOffsetX / width);
    setActiveIndex(index);
  };

  const onScrollToIndexFailed = (info) => {
    const wait = new Promise(resolve => setTimeout(resolve, 500));
    wait.then(() => {
      flatListRef.current?.scrollToIndex({ index: info.index, animated: true });
    });
  };

  return (
    <View style={{ marginTop: 20, marginBottom: 5, backgroundColor: 'white' }}>
      <FlatList
        ref={flatListRef
        }
        data={sliderList
        }
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false
        }
        keyExtractor={(item, index) => index.toString()}
        renderItem={({ item }) => (
          <Image
            source={{ uri: item?.imageUrl }}
            cachePolicy="memory-disk"
            transition={0
            }
            style={styles.image
            }
          />
        )}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        scrollEventThrottle={16}
        decelerationRate={Platform.OS === 'android' ? 'normal' : 'fast'}
        snapToAlignment="center"
        snapToInterval={width}
        onScrollToIndexFailed={onScrollToIndexFailed}
        removeClippedSubviews={false}
        getItemLayout={(data, index) => ({
          length: width,
          offset: width * index,
          index
        })}
      />
      {/* Indicator */}
      <View style={styles.indicatorContainer}>
        {sliderList.map((_, index) => (
          <View
            key={index
            }
            style={[
              styles.dot,
              { backgroundColor: index === activeIndex ? Colors.light.primary : 'gray' }
            ]}
          />
        ))}
      </View>
    </View>
  );
};

export default PromotionalSlider;

const styles = StyleSheet.create({
  image: {
    width: Dimensions.get('window').width * 0.9,
    height: 200,
    borderRadius: 15,
    marginHorizontal: Dimensions.get('window').width * 0.05,
    overflow: 'hidden',
    alignSelf: 'center',
    marginTop: 10
  },
  indicatorContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 10
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 5,
    marginHorizontal: 2
  }
});
