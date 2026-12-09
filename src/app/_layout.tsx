import "../../global.css";
import React, { useEffect } from "react";
import { View, ActivityIndicator } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  useFonts,
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from "@expo-google-fonts/space-grotesk";
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
  JetBrainsMono_700Bold,
} from "@expo-google-fonts/jetbrains-mono";
import { AppSessionProvider, useAppSession } from "@/context/AppSessionContext";
import { NfceProvider } from "@/context/NfceContext";
import { LocationProvider } from "@/context/LocationContext";
import { ShoppingProvider } from "@/context/ShoppingContext";
import { TripProvider } from "@/context/TripContext";
import { COLOR_SCHEME, PALETTE } from "@/theme/tokens";

function AuthGate() {
  const { isHydrated, user } = useAppSession();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!isHydrated) return;

    const inAuthGroup = segments[0] === "(auth)";

    if (!user && !inAuthGroup) {
      router.replace("/(auth)/login");
    } else if (user && inAuthGroup) {
      router.replace("/(tabs)");
    }
  }, [isHydrated, user, segments, router]);

  if (!isHydrated) {
    return (
      <View className="flex-1 bg-carbon-900 items-center justify-center">
        <ActivityIndicator size="small" color={PALETTE.signal[500]} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: PALETTE.carbon[900] },
        animation: "fade",
      }}
    />
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
    JetBrainsMono_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: PALETTE.carbon[900],
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator size="small" color={PALETTE.signal[500]} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <AppSessionProvider>
        <LocationProvider>
          <NfceProvider>
            <TripProvider>
              <ShoppingProvider>
                <StatusBar
                  style={COLOR_SCHEME === "light" ? "dark" : "light"}
                />
                <AuthGate />
              </ShoppingProvider>
            </TripProvider>
          </NfceProvider>
        </LocationProvider>
      </AppSessionProvider>
    </SafeAreaProvider>
  );
}
