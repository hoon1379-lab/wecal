import NetInfo from '@react-native-community/netinfo';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';
import { WebView, type WebViewNavigation } from 'react-native-webview';

const WEB_ORIGIN = process.env.EXPO_PUBLIC_WECAL_URL ?? 'https://wecal-juhoon-lim.vercel.app';
const APP_URL = `${WEB_ORIGIN}/app`;

function isWeCalUrl(url: string) {
  try {
    return new URL(url).origin === new URL(WEB_ORIGIN).origin;
  } catch {
    return false;
  }
}

function isBillingUrl(url: string) {
  try {
    return isWeCalUrl(url) && new URL(url).pathname.startsWith('/billing');
  } catch {
    return false;
  }
}

function WeCalApp() {
  const webViewRef = useRef<WebView<object>>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [isConnected, setIsConnected] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsConnected(state.isConnected !== false);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBack) return false;
      webViewRef.current?.goBack();
      return true;
    });
    return () => subscription.remove();
  }, [canGoBack]);

  const retry = useCallback(() => {
    setLoadError(false);
    setIsLoading(true);
    setReloadKey((value) => value + 1);
  }, []);

  const handleNavigation = useCallback((request: WebViewNavigation) => {
    const { url } = request;

    if (isBillingUrl(url)) {
      Alert.alert(
        'Google Play 결제 준비 중',
        'Android 앱 결제는 Google Play 정책에 맞춘 인앱결제로 제공할 예정입니다. 현재 이용권 관리는 웹사이트에서 확인해 주세요.',
      );
      return false;
    }

    if (isWeCalUrl(url)) return true;

    if (/^(https?:|mailto:|tel:|sms:|kakaotalk:)/i.test(url)) {
      void Linking.openURL(url);
    }
    return false;
  }, []);

  if (!isConnected) {
    return (
      <SafeAreaView style={styles.stateScreen}>
        <StatusBar style="dark" />
        <View style={styles.logoMark}>
          <Text style={styles.logoText}>W</Text>
        </View>
        <Text style={styles.stateTitle}>인터넷 연결이 필요해요</Text>
        <Text style={styles.stateDescription}>연결 상태를 확인한 뒤 다시 시도해 주세요.</Text>
        <Pressable accessibilityRole="button" onPress={retry} style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>다시 시도</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (loadError) {
    return (
      <SafeAreaView style={styles.stateScreen}>
        <StatusBar style="dark" />
        <View style={styles.logoMark}>
          <Text style={styles.logoText}>W</Text>
        </View>
        <Text style={styles.stateTitle}>WeCal을 불러오지 못했어요</Text>
        <Text style={styles.stateDescription}>잠시 후 다시 시도해 주세요.</Text>
        <Pressable accessibilityRole="button" onPress={retry} style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>새로고침</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <WebView<object>
        key={reloadKey}
        ref={webViewRef}
        source={{ uri: APP_URL }}
        style={styles.webView}
        onLoadStart={() => {
          setLoadError(false);
          setIsLoading(true);
        }}
        onLoadEnd={() => setIsLoading(false)}
        onError={() => {
          setIsLoading(false);
          setLoadError(true);
        }}
        onHttpError={({ nativeEvent }) => {
          if (nativeEvent.url === APP_URL && nativeEvent.statusCode >= 500) {
            setIsLoading(false);
            setLoadError(true);
          }
        }}
        onNavigationStateChange={({ canGoBack: nextCanGoBack }) => setCanGoBack(nextCanGoBack)}
        onShouldStartLoadWithRequest={handleNavigation}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        domStorageEnabled
        javaScriptEnabled
        pullToRefreshEnabled
        setSupportMultipleWindows={false}
        mixedContentMode="never"
        applicationNameForUserAgent="WeCalAndroid/1.0"
      />
      {isLoading ? (
        <View accessibilityLabel="WeCal 불러오는 중" style={styles.loadingOverlay}>
          <View style={styles.loadingCard}>
            <ActivityIndicator color="#087cf0" size="large" />
            <Text style={styles.loadingText}>WeCal을 불러오는 중...</Text>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <WeCalApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  webView: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  loadingOverlay: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f7faff',
  },
  loadingCard: {
    alignItems: 'center',
    gap: 16,
  },
  loadingText: {
    color: '#41536a',
    fontSize: 15,
    fontWeight: '600',
  },
  stateScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    backgroundColor: '#f7faff',
  },
  logoMark: {
    width: 68,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    borderRadius: 20,
    backgroundColor: '#087cf0',
  },
  logoText: {
    color: '#ffffff',
    fontSize: 34,
    fontWeight: '800',
  },
  stateTitle: {
    color: '#142033',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  stateDescription: {
    marginTop: 10,
    color: '#68788f',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  primaryButton: {
    minWidth: 136,
    marginTop: 28,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#087cf0',
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
});
