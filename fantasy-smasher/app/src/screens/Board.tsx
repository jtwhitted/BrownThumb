import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlayerRow } from '../components/PlayerRow';
import { PlayerSheet } from '../components/PlayerSheet';
import { SourcesSheet } from '../components/SourcesSheet';
import { availability, buildRows, countByPosition, filterPlayers, movementOf, mySquad, timeAgo, type Only, type Row } from '../board';
import { scoringLabel, sportById } from '../config';
import { thump, tap } from '../haptics';
import type { Selection } from '../storage';
import { colors, fonts, positionPalette, radius } from '../theme';
import type { Player } from '../types';
import { useDraft } from '../useDraft';
import { useRankings } from '../useRankings';

export function BoardScreen({ selection, onBack }: { selection: Selection; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const sport = sportById(selection.sport);
  const { data, baseline, loading, refreshing, error, notice, offline, refresh } = useRankings(selection);
  const { draft, mark, reset } = useDraft(selection.sport, data?.season);

  const [tab, setTab] = useState('ALL');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [hideTaken, setHideTaken] = useState(false);
  const [only, setOnly] = useState<Only>('all');
  const [open, setOpen] = useState<Player | null>(null);
  const [showSources, setShowSources] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const positions = data?.positions ?? sport.positions;
  const posColor = useCallback((pos: string) => positionPalette[Math.max(0, positions.indexOf(pos)) % positionPalette.length], [positions]);

  const players = data?.players ?? [];
  const counts = useMemo(() => countByPosition(players, positions), [players, positions]);
  const filtered = useMemo(() => filterPlayers(players, draft, { tab, query, hideTaken, only }), [players, draft, tab, query, hideTaken, only]);
  const rows = useMemo(() => buildRows(filtered, tab, only !== 'mine'), [filtered, tab, only]);
  const squad = useMemo(() => mySquad(players, draft, positions), [players, draft, positions]);

  // Show each refresh's result for a few seconds.
  useEffect(() => {
    if (!notice) return;
    setBanner(notice);
    const t = setTimeout(() => setBanner(null), 4500);
    return () => clearTimeout(t);
  }, [notice]);

  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!refreshing) {
      spin.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [refreshing, spin]);

  const onPressPlayer = useCallback((p: Player) => {
    tap();
    setOpen(p);
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: Row }) =>
      item.kind === 'tier' ? (
        <View style={styles.tier}>
          <Text style={styles.tierText}>TIER {item.tier}</Text>
          <View style={styles.tierLine} />
          <Text style={styles.tierCount}>{item.count}</Text>
        </View>
      ) : (
        <PlayerRow
          player={item.player}
          tab={tab}
          posColor={posColor(item.player.pos)}
          availability={availability(draft, item.player.id)}
          movement={movementOf(baseline?.ranks, item.player)}
          onPress={onPressPlayer}
        />
      ),
    [tab, posColor, draft, baseline, onPressPlayer],
  );

  const title = `${sport.league} · ${scoringLabel(selection.sport, selection.scoring)}`;
  const spinDeg = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const partial = data && data.sourcesOk < data.sourcesTotal;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back to game picker" style={styles.iconBtn}>
          <Text style={styles.iconText}>‹</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {data ? `${data.season} · updated ${timeAgo(data.generatedAt)}` : 'Gathering the rankings…'}
          </Text>
        </View>
        <Pressable onPress={() => setSearching((s) => !s)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Search players" style={styles.iconBtn}>
          <Text style={styles.iconText}>⌕</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            tap();
            refresh();
          }}
          disabled={refreshing}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Refresh rankings"
          style={[styles.iconBtn, styles.refreshBtn]}
        >
          <Animated.Text style={[styles.iconText, { color: colors.voltInk, transform: [{ rotate: spinDeg }] }]}>↻</Animated.Text>
        </Pressable>
      </View>

      {data && (
        <Pressable onPress={() => setShowSources(true)} accessibilityRole="button" style={styles.sourceBar}>
          <View style={styles.dots}>
            {data.sources.map((s) => (
              <View key={s.id} style={[styles.sdot, { backgroundColor: s.ok ? colors.volt : colors.coral }]} />
            ))}
          </View>
          <Text style={[styles.sourceText, partial && { color: colors.amber }]}>
            {partial ? `${data.sourcesOk} of ${data.sourcesTotal} sources answered` : `${data.sourcesOk} sources blended`}
            {data.sources.filter((s) => s.ok).length ? `  ·  ${data.sources.filter((s) => s.ok).map((s) => s.name).slice(0, 3).join(', ')}…` : ''}
          </Text>
          <Text style={styles.sourceMore}>Details ›</Text>
        </Pressable>
      )}

      {searching && (
        <View style={styles.search}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search a player or team"
            placeholderTextColor={colors.faint}
            autoFocus
            autoCorrect={false}
            style={styles.input}
            accessibilityLabel="Search players"
          />
          {!!query && (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Text style={styles.clear}>✕</Text>
            </Pressable>
          )}
        </View>
      )}

      <View>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={['ALL', ...positions]}
          keyExtractor={(x) => x}
          contentContainerStyle={styles.tabs}
          renderItem={({ item }) => {
            const on = item === tab;
            const c = item === 'ALL' ? colors.volt : posColor(item);
            return (
              <Pressable
                onPress={() => {
                  tap();
                  setTab(item);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[styles.tab, on && { backgroundColor: c, borderColor: c }]}
              >
                <Text style={[styles.tabText, on && { color: colors.voltInk }]}>{item === 'ALL' ? 'OVERALL' : item}</Text>
                <Text style={[styles.tabCount, on && { color: colors.voltInk }]}>{counts[item] ?? 0}</Text>
              </Pressable>
            );
          }}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filtersScroll} contentContainerStyle={styles.filters}>
        <Chip label="Hide taken" on={hideTaken} onPress={() => setHideTaken((v) => !v)} />
        <Chip label="Wild cards" on={only === 'debates'} onPress={() => setOnly(only === 'debates' ? 'all' : 'debates')} />
        <Chip label={`My squad${draft.mine.length ? ` (${draft.mine.length})` : ''}`} on={only === 'mine'} onPress={() => setOnly(only === 'mine' ? 'all' : 'mine')} />
        {(draft.taken.length > 0 || draft.mine.length > 0) && (
          <Pressable onPress={reset} hitSlop={8} accessibilityRole="button" accessibilityLabel="Clear draft marks">
            <Text style={styles.reset}>Clear marks</Text>
          </Pressable>
        )}
      </ScrollView>

      {only === 'mine' && squad.length > 0 && (
        <Text style={styles.squad}>{squad.map((g) => `${g.pos} ${g.players.length}`).join('  ·  ')}</Text>
      )}

      {banner && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>{banner}</Text>
        </View>
      )}
      {error && (
        <View style={[styles.banner, styles.bannerBad]}>
          <Text style={styles.bannerText}>
            {error}
            {offline ? ' Showing your last saved rankings.' : ''}
          </Text>
        </View>
      )}

      {loading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.volt} size="large" />
          <Text style={styles.centerText}>Rounding up the rankings…</Text>
          <Text style={styles.centerSub}>This can take a few seconds the first time.</Text>
        </View>
      ) : !data ? (
        <View style={styles.center}>
          <Text style={styles.centerText}>No rankings yet</Text>
          <Text style={styles.centerSub}>{error ?? 'Something went wrong.'}</Text>
          <Pressable onPress={refresh} style={styles.retry} accessibilityRole="button">
            <Text style={styles.retryText}>TRY AGAIN</Text>
          </Pressable>
        </View>
      ) : players.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.centerText}>No rankings are out for {data.season} yet</Text>
          <Text style={styles.centerSub}>The sources haven’t posted lists for this season. Check back soon and tap refresh.</Text>
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.key}
          renderItem={renderItem}
          extraData={draft}
          initialNumToRender={18}
          windowSize={9}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          refreshControl={<RefreshControl refreshing={refreshing && !!data} onRefresh={refresh} tintColor={colors.volt} colors={[colors.volt]} progressBackgroundColor={colors.surface} />}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.centerText}>{only === 'mine' ? 'Your squad is empty' : 'Nobody matches that'}</Text>
              <Text style={styles.centerSub}>
                {only === 'mine' ? 'Tap a player and choose “Mine!” as you draft.' : 'Try another position, clear the search, or switch a filter off.'}
              </Text>
            </View>
          }
        />
      )}

      <PlayerSheet
        player={open}
        sources={data?.sources.filter((s) => s.ok) ?? []}
        draft={draft}
        posColor={open ? posColor(open.pos) : colors.chalk}
        onMark={(id, to) => {
          thump();
          mark(id, to);
          if (to !== 'open') setOpen(null);
        }}
        onClose={() => setOpen(null)}
      />
      <SourcesSheet data={data} visible={showSources} onClose={() => setShowSources(false)} />
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && { color: colors.voltInk }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10 },
  iconBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  refreshBtn: { backgroundColor: colors.volt, borderColor: colors.volt },
  iconText: { fontFamily: fonts.bodySemi, fontSize: 22, color: colors.chalk, lineHeight: 26 },
  title: { fontFamily: fonts.display, fontSize: 26, color: colors.chalk, letterSpacing: 0.5, lineHeight: 28 },
  subtitle: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.muted },
  sourceBar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 14, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: colors.surface, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line },
  dots: { flexDirection: 'row', gap: 4 },
  sdot: { width: 8, height: 8, borderRadius: 4 },
  sourceText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.muted },
  sourceMore: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.volt },
  search: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 14, marginTop: 10, paddingHorizontal: 14, backgroundColor: colors.surface, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.volt },
  input: { flex: 1, height: 44, fontFamily: fonts.bodyMedium, fontSize: 16, color: colors.chalk, outlineStyle: 'none' } as never,
  clear: { color: colors.muted, fontSize: 16, paddingLeft: 8 },
  tabs: { paddingHorizontal: 14, paddingVertical: 12, gap: 8 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 38, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.surface },
  tabText: { fontFamily: fonts.display, fontSize: 17, letterSpacing: 1, color: colors.chalk },
  tabCount: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.muted },
  filtersScroll: { flexGrow: 0, flexShrink: 0, height: 40, marginBottom: 6 },
  filters: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  chip: { paddingHorizontal: 12, height: 32, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: colors.volt, borderColor: colors.volt },
  chipText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.muted },
  reset: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.coral, paddingHorizontal: 6 },
  squad: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.volt, letterSpacing: 1, paddingHorizontal: 16, paddingBottom: 6 },
  banner: { marginHorizontal: 14, marginBottom: 8, paddingVertical: 8, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: 'rgba(199,245,74,0.14)' },
  bannerBad: { backgroundColor: 'rgba(255,122,122,0.16)' },
  bannerText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.chalk },
  tier: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  tierText: { fontFamily: fonts.display, fontSize: 15, letterSpacing: 2, color: colors.volt },
  tierLine: { flex: 1, height: 1, backgroundColor: colors.line },
  tierCount: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.faint },
  sep: { height: 1, backgroundColor: colors.line, marginLeft: 72, opacity: 0.6 },
  center: { alignItems: 'center', justifyContent: 'center', padding: 36, gap: 10, flexGrow: 1 },
  centerText: { fontFamily: fonts.display, fontSize: 24, color: colors.chalk, textAlign: 'center' },
  centerSub: { fontFamily: fonts.body, fontSize: 15, color: colors.muted, textAlign: 'center', lineHeight: 21 },
  retry: { marginTop: 8, backgroundColor: colors.volt, paddingHorizontal: 26, height: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  retryText: { fontFamily: fonts.display, fontSize: 18, letterSpacing: 1.5, color: colors.voltInk },
});
