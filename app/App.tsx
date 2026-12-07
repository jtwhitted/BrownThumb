import React, { useState } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { CormorantGaramond_500Medium_Italic, CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond';
import { Lora_400Regular, Lora_600SemiBold } from '@expo-google-fonts/lora';
import type { RootStackParamList } from './src/navigation';
import { colors, fonts } from './src/theme';
import { HomeScreen } from './src/screens/Home';
import { ScanScreen } from './src/screens/Scan';
import { ResultScreen } from './src/screens/Result';
import { NameScreen } from './src/screens/Name';
import { PlantScreen } from './src/screens/Plant';
import { HistoryScreen } from './src/screens/History';
import { Splash } from './src/components/Splash';

const Stack = createNativeStackNavigator<RootStackParamList>();

const navTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: colors.ground, card: colors.ground, text: colors.ink, border: colors.rule, primary: colors.forest },
};

const header = {
  headerStyle: { backgroundColor: colors.ground },
  headerShadowVisible: false,
  headerTintColor: colors.forest,
  headerTitleStyle: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
  headerBackButtonDisplayMode: 'minimal' as const,
};

export default function App() {
  const [loaded] = useFonts({ CormorantGaramond_600SemiBold, CormorantGaramond_500Medium_Italic, Lora_400Regular, Lora_600SemiBold });
  const [splashDone, setSplashDone] = useState(false);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1, backgroundColor: colors.ground }}>
        {loaded ? (
          <NavigationContainer theme={navTheme}>
            <Stack.Navigator screenOptions={header}>
              <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
              <Stack.Screen name="Scan" component={ScanScreen} options={{ headerShown: false, animation: 'fade' }} />
              <Stack.Screen name="Result" component={ResultScreen} options={{ title: '' }} />
              <Stack.Screen name="Name" component={NameScreen} options={{ title: 'New to your garden' }} />
              <Stack.Screen name="Plant" component={PlantScreen} options={{ title: '' }} />
              <Stack.Screen name="History" component={HistoryScreen} options={{ title: '' }} />
            </Stack.Navigator>
          </NavigationContainer>
        ) : null}
        {splashDone ? null : <Splash ready={loaded} onDone={() => setSplashDone(true)} />}
      </View>
    </SafeAreaProvider>
  );
}
