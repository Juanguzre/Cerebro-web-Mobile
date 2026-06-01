// components/sudoku/CompletionDialog.tsx

import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';

import { type CompletionRewardsResult } from '@/domain/sudoku/sudokuRepository';
import { formatSudokuTime } from '@/domain/sudoku/sudokuUtils';

type CompletionRewardsState = {
    state: 'idle' | 'pending' | 'ready' | 'failed' | 'unavailable';
    xpGain: number;
    eloChange: number;
    result: CompletionRewardsResult['result'];
};

type CompletionDialogProps = {
    visible: boolean;
    score: number;
    seconds: number;
    errorCount: number;
    hintsUsed: number;
    difficultyLabel: string;
    completionRewards: CompletionRewardsState;
    streakMessage: string;
    improvedBestTime: boolean;
    onPlayAgain: () => void;
    onClose: () => void;
};

const lightPalette = {
    surface: '#ffffff',
    text: '#222831',
    mutedText: '#576273',
    accent: '#76abae',
    gold: '#f5a623',
    green: '#4caf50',
    red: '#e53935',
    statBg: '#f4f7f8',
    bestTimeBg: '#fff8e1',
    bestTimeBorder: '#ffe082',
    bestTimeText: '#f57f17',
};

const darkPalette = {
    surface: '#222831',
    text: '#e8edf3',
    mutedText: '#b8c0cc',
    accent: '#76abae',
    gold: '#ffd54f',
    green: '#66bb6a',
    red: '#ef5350',
    statBg: '#2c333d',
    bestTimeBg: '#2d2a1a',
    bestTimeBorder: '#5a4a00',
    bestTimeText: '#ffd54f',
};

function ResultBadge({
    result,
    palette,
}: {
    result: CompletionRewardsState['result'];
    palette: typeof lightPalette;
}) {
    if (!result) return null;

    const config = {
        victoria: { label: 'Victoria', color: palette.green, icon: 'trophy' },
        derrota: { label: 'Derrota', color: palette.red, icon: 'close-circle' },
        empate: { label: 'Empate', color: palette.accent, icon: 'equal' },
    }[result] ?? { label: result, color: palette.mutedText, icon: 'information' };

    return (
        <View style={[styles.resultBadge, { backgroundColor: config.color + '22', borderColor: config.color }]}>
            <MaterialCommunityIcons name={config.icon as any} size={14} color={config.color} />
            <Text style={[styles.resultBadgeText, { color: config.color }]}>
                {config.label}
            </Text>
        </View>
    );
}

function StatCell({
    icon,
    label,
    value,
    palette,
}: {
    icon: string;
    label: string;
    value: string;
    palette: typeof lightPalette;
}) {
    return (
        <View style={[styles.statCell, { backgroundColor: palette.statBg }]}>
            <MaterialCommunityIcons name={icon as any} size={18} color={palette.accent} />
            <Text variant="labelLarge" style={{ color: palette.text, fontWeight: '700' }}>
                {value}
            </Text>
            <Text variant="labelSmall" style={{ color: palette.mutedText }}>
                {label}
            </Text>
        </View>
    );
}

export function CompletionDialog({
    visible,
    score,
    seconds,
    errorCount,
    hintsUsed,
    difficultyLabel,
    completionRewards,
    streakMessage,
    improvedBestTime,
    onPlayAgain,
    onClose,
}: CompletionDialogProps) {
    const theme = useTheme();
    const palette = theme.dark ? darkPalette : lightPalette;

    const formattedElo =
        completionRewards.eloChange > 0
            ? `+${completionRewards.eloChange}`
            : String(completionRewards.eloChange);

    return (
        <Portal>
            <Dialog
                visible={visible}
                onDismiss={onClose}
                style={[styles.dialog, { backgroundColor: palette.surface }]}
            >
                {/* ─── Header ─────────────────────────────────────────────────── */}
                <View style={styles.header}>
                    <Text style={styles.trophy}>🏆</Text>
                    <Text variant="headlineSmall" style={[styles.title, { color: palette.text }]}>
                        Sudoku completado
                    </Text>
                    <Text variant="labelMedium" style={{ color: palette.mutedText }}>
                        {difficultyLabel}
                    </Text>
                </View>

                <Dialog.Content style={styles.dialogContent}>

                    {/* ─── Score ──────────────────────────────────────────────────── */}
                    <View style={styles.scoreWrap}>
                        <Text variant="displaySmall" style={[styles.score, { color: palette.accent }]}>
                            {score.toLocaleString()}
                        </Text>
                        <Text variant="labelMedium" style={{ color: palette.mutedText }}>
                            puntos
                        </Text>
                        {completionRewards.state === 'ready' ? (
                            <ResultBadge result={completionRewards.result} palette={palette} />
                        ) : null}
                    </View>

                    {/* ─── Best time banner ────────────────────────────────────────── */}
                    {improvedBestTime ? (
                        <View style={[
                            styles.bestTimeBanner,
                            {
                                backgroundColor: palette.bestTimeBg,
                                borderColor: palette.bestTimeBorder,
                            },
                        ]}>
                            <MaterialCommunityIcons name="star" size={16} color={palette.bestTimeText} />
                            <Text variant="labelMedium" style={{ color: palette.bestTimeText, fontWeight: '700' }}>
                                ¡Nuevo mejor tiempo!
                            </Text>
                            <MaterialCommunityIcons name="star" size={16} color={palette.bestTimeText} />
                        </View>
                    ) : null}

                    {/* ─── Stats grid ──────────────────────────────────────────────── */}
                    <View style={styles.statsGrid}>
                        <StatCell
                            icon="timer-outline"
                            label="Tiempo"
                            value={formatSudokuTime(seconds)}
                            palette={palette}
                        />
                        <StatCell
                            icon="alert-circle-outline"
                            label="Errores"
                            value={String(errorCount)}
                            palette={palette}
                        />
                        <StatCell
                            icon="lightbulb-on-outline"
                            label="Pistas"
                            value={String(hintsUsed)}
                            palette={palette}
                        />
                    </View>

                    {/* ─── Rewards ─────────────────────────────────────────────────── */}
                    {completionRewards.state === 'pending' ? (
                        <View style={styles.rewardsRow}>
                            <ActivityIndicator size="small" color={palette.accent} />
                            <Text variant="bodySmall" style={{ color: palette.mutedText }}>
                                Sincronizando resultados...
                            </Text>
                        </View>
                    ) : null}

                    {completionRewards.state === 'ready' ? (
                        <View style={[styles.rewardsCard, { backgroundColor: palette.statBg }]}>
                            <View style={styles.rewardRow}>
                                <MaterialCommunityIcons name="lightning-bolt" size={16} color={palette.gold} />
                                <Text variant="labelMedium" style={{ color: palette.text }}>
                                    XP ganada
                                </Text>
                                <Text variant="labelLarge" style={[styles.rewardValue, { color: palette.gold }]}>
                                    +{completionRewards.xpGain}
                                </Text>
                            </View>
                            <View style={styles.rewardRow}>
                                <MaterialCommunityIcons name="sword" size={16} color={palette.accent} />
                                <Text variant="labelMedium" style={{ color: palette.text }}>
                                    ELO
                                </Text>
                                <Text
                                    variant="labelLarge"
                                    style={[
                                        styles.rewardValue,
                                        { color: completionRewards.eloChange >= 0 ? palette.green : palette.red },
                                    ]}
                                >
                                    {formattedElo}
                                </Text>
                            </View>
                        </View>
                    ) : null}

                    {completionRewards.state === 'unavailable' ? (
                        <View style={styles.rewardsRow}>
                            <MaterialCommunityIcons name="account-off-outline" size={16} color={palette.mutedText} />
                            <Text variant="bodySmall" style={{ color: palette.mutedText }}>
                                Inicia sesion para sincronizar XP y ELO.
                            </Text>
                        </View>
                    ) : null}

                    {completionRewards.state === 'failed' ? (
                        <View style={styles.rewardsRow}>
                            <MaterialCommunityIcons name="cloud-off-outline" size={16} color={palette.mutedText} />
                            <Text variant="bodySmall" style={{ color: palette.mutedText }}>
                                No pudimos sincronizar las recompensas.
                            </Text>
                        </View>
                    ) : null}

                    {/* ─── Streak ──────────────────────────────────────────────────── */}
                    {streakMessage ? (
                        <View style={styles.rewardsRow}>
                            <MaterialCommunityIcons name="fire" size={16} color={palette.gold} />
                            <Text variant="bodySmall" style={{ color: palette.mutedText }}>
                                {streakMessage}
                            </Text>
                        </View>
                    ) : null}

                </Dialog.Content>

                {/* ─── Actions ─────────────────────────────────────────────────── */}
                <Dialog.Actions style={styles.actions}>
                    <Button
                        mode="outlined"
                        onPress={onClose}
                        style={styles.actionButton}
                    >
                        Cerrar
                    </Button>
                    <Button
                        mode="contained"
                        onPress={onPlayAgain}
                        style={styles.actionButton}
                        icon="refresh"
                    >
                        Jugar otra vez
                    </Button>
                </Dialog.Actions>
            </Dialog>
        </Portal>
    );
}

const styles = StyleSheet.create({
    dialog: {
        borderRadius: 20,
        marginHorizontal: 16,
    },
    header: {
        alignItems: 'center',
        paddingTop: 24,
        paddingBottom: 8,
        gap: 4,
    },
    trophy: {
        fontSize: 48,
        lineHeight: 56,
    },
    title: {
        fontWeight: '800',
        textAlign: 'center',
    },
    dialogContent: {
        gap: 16,
        paddingTop: 8,
    },
    scoreWrap: {
        alignItems: 'center',
        gap: 4,
    },
    score: {
        fontWeight: '800',
        letterSpacing: -1,
    },
    resultBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
        marginTop: 4,
    },
    resultBadgeText: {
        fontSize: 12,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.8,
    },
    bestTimeBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 12,
        borderWidth: 1,
    },
    statsGrid: {
        flexDirection: 'row',
        gap: 8,
    },
    statCell: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        paddingVertical: 12,
        borderRadius: 12,
    },
    rewardsCard: {
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 10,
    },
    rewardRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    rewardValue: {
        marginLeft: 'auto',
        fontWeight: '800',
    },
    rewardsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    actions: {
        paddingHorizontal: 16,
        paddingBottom: 16,
        gap: 8,
    },
    actionButton: {
        flex: 1,
        borderRadius: 999,
    },
});


