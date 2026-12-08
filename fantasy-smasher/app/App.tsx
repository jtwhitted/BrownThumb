import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Barlow_400Regular } from '@expo-google-fonts/barlow/400Regular';
import { Barlow_500Medium } from '@expo-google-fonts/barlow/500Medium';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { Splash } from './src/components/Splash';
import { BoardScreen } from './src/screens/Board';
import { HomeScreen } from './src/screens/Home';
import { loadSelection, saveSelection, type Selection } from './src/storage';
import { colors } from './src/theme';

export default function App() {
  const [fontsReady] = useFonts({ Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, BarlowCondensed_600SemiBold, BarlowCondensed_700Bold });
  const [splashDone, setSplashDone] = useState(false);
  const [remembered, setRemembered] = useState<Selection | null | undefined>(undefined); // undefined = still reading
  const [board, setBoard] = useState<Selection | null>(null);

  useEffect(() => {
    loadSelection().then(setRemembered);
  }, []);

  const go = useCallback((s: Selection) => {
    setRemembered(s);
    saveSelection(s);
    setBoard(s);
  }, []);

  // Android's back button goes from the board to the game picker instead of closing the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (board) {
        setBoard(null);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [board]);

  const ready = fontsReady && remembered !== undefined;

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: colors.ground }}>
        {ready &&
          (board ? (
            <BoardScreen key={`${board.sport}:${board.scoring}`} selection={board} onBack={() => setBoard(null)} />
          ) : (
            <HomeScreen initial={remembered ?? null} onGo={go} />
          ))}
        {splashDone ? null : <Splash ready={ready} onDone={() => setSplashDone(true)} />}
      </View>
    </SafeAreaProvider>
  );
}
