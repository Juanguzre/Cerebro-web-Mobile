// components/tournaments/TournamentCard.tsx

import * as Clipboard from 'expo-clipboard';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';

import { useAppTheme } from '@/constants/theme';
import {
    buildTournamentInviteMessage,
    formatTournamentDate,
    formatTournamentModeLabel,
    formatTournamentState,
    getTournamentConfigSummary,
    getTournamentDescription,
    getTournamentId,
    getTournamentOwnerLabel,
    getTournamentVisibilityLabel,
} from '@/domain/tournament/tournamentUtils';
import { type TournamentRecord } from '@/domain/tournament/types';
import { type SessionUser } from '@/services/apiServices';

type TournamentCardProps = {
    tournament: TournamentRecord;
    user: SessionUser | null;
    isOwned: boolean;
    isJoined: boolean;
    isOfficial: boolean;
    onPress: () => void;
    onJoin: () => void;
};

export function TournamentCard({
    tournament,
    user,
    isOwned,
    isJoined,
    isOfficial,
    onPress,
    onJoin,
}: TournamentCardProps) {
    const theme = useAppTheme();
    const configSummary = getTournamentConfigSummary(tournament);
    const accessCode = String(tournament.codigoAcceso ?? '').trim();
    const isPrivate = tournament.esPublico === false;
    const cardKey = getTournamentId(tournament);

    async function handleCopyValue(value: string, successMessage: string) {
        if (!value.trim()) {
            Alert.alert('Sin contenido', 'No habia informacion para copiar.');
            return;
        }
        await Clipboard.setStringAsync(value);
        Alert.alert('Copiado', successMessage);
    }

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Ver ${String(tournament.nombre ?? 'torneo')}`}
            onPress={onPress}
            style={({ pressed }) => [
                styles.card,
                { borderBottomColor: theme.colors.outline + '55' },
                pressed && styles.cardPressed,
            ]}
        >
            {/* ─── Header ─────────────────────────────────────────────────── */}
            <View style={styles.cardHeader}>
                <View style={styles.cardHeaderCopy}>
                    <Text style={[styles.cardEyebrow, { color: theme.colors.primary }]}>
                        {formatTournamentModeLabel(tournament)}
                    </Text>
                    <Text style={[styles.cardTitle, { color: theme.colors.onSurface }]}>
                        {String(tournament.nombre ?? 'Torneo sin nombre')}
                    </Text>
                </View>

                <View style={styles.badgeColumn}>
                    {isOfficial ? (
                        <View style={[styles.badge, { backgroundColor: theme.colors.primary + '33' }]}>
                            <Text style={[styles.badgeLabel, { color: theme.colors.primary }]}>
                                Oficial
                            </Text>
                        </View>
                    ) : null}
                    {isOwned ? (
                        <View style={[styles.badge, { backgroundColor: theme.colors.secondary + '33' }]}>
                            <Text style={[styles.badgeLabel, { color: theme.colors.onSurface }]}>
                                Tuyo
                            </Text>
                        </View>
                    ) : null}
                    {isJoined && !isOwned ? (
                        <View style={[styles.badge, { backgroundColor: theme.colors.surfaceVariant }]}>
                            <Text style={[styles.badgeLabel, { color: theme.colors.onSurfaceVariant }]}>
                                Inscrito
                            </Text>
                        </View>
                    ) : null}
                    <View style={[styles.badge, { backgroundColor: theme.colors.surfaceVariant }]}>
                        <Text style={[styles.badgeLabel, { color: theme.colors.onSurfaceVariant }]}>
                            {formatTournamentState(tournament.estado)}
                        </Text>
                    </View>
                </View>
            </View>

            {/* ─── Description ─────────────────────────────────────────────── */}
            <Text style={[styles.cardDescription, { color: theme.colors.onSurfaceVariant }]}>
                {getTournamentDescription(tournament)}
            </Text>

            {/* ─── Meta grid ───────────────────────────────────────────────── */}
            <View style={styles.metaGrid}>
                <View style={[styles.metaCard, styles.metaCardLeft]}>
                    <Text style={[styles.metaLabel, { color: theme.colors.onSurfaceVariant }]}>
                        Inicio
                    </Text>
                    <Text style={[styles.metaValue, { color: theme.colors.onSurface }]}>
                        {formatTournamentDate(tournament.fechaInicio)}
                    </Text>
                </View>
                <View style={[styles.metaCard, styles.metaCardRight]}>
                    <Text style={[styles.metaLabel, { color: theme.colors.onSurfaceVariant }]}>
                        Fin
                    </Text>
                    <Text style={[styles.metaValue, { color: theme.colors.onSurface }]}>
                        {formatTournamentDate(tournament.fechaFin)}
                    </Text>
                </View>
                <View style={[styles.metaCard, styles.metaCardLeft]}>
                    <Text style={[styles.metaLabel, { color: theme.colors.onSurfaceVariant }]}>
                        Visibilidad
                    </Text>
                    <Text style={[styles.metaValue, { color: theme.colors.onSurface }]}>
                        {getTournamentVisibilityLabel(tournament)}
                    </Text>
                </View>
                <View style={[styles.metaCard, styles.metaCardRight]}>
                    <Text style={[styles.metaLabel, { color: theme.colors.onSurfaceVariant }]}>
                        Creador
                    </Text>
                    <Text style={[styles.metaValue, { color: theme.colors.onSurface }]}>
                        {getTournamentOwnerLabel(tournament, user)}
                    </Text>
                </View>
            </View>

            {/* ─── Config chips ─────────────────────────────────────────────── */}
            <View style={styles.chipRow}>
                {configSummary.length ? (
                    configSummary.map((item) => (
                        <View
                            key={`${cardKey}-${item}`}
                            style={[styles.chip, { backgroundColor: theme.colors.primary + '20' }]}
                        >
                            <Text style={[styles.chipLabel, { color: theme.colors.onSurface }]}>
                                {item}
                            </Text>
                        </View>
                    ))
                ) : (
                    <View style={[styles.chip, { backgroundColor: theme.colors.primary + '20' }]}>
                        <Text style={[styles.chipLabel, { color: theme.colors.onSurface }]}>
                            Sin reglas resumidas
                        </Text>
                    </View>
                )}
            </View>

            {/* ─── Action button ────────────────────────────────────────────── */}
            <View style={styles.cardActions}>
                {isOwned ? (
                    <Button mode="outlined" onPress={onPress} style={styles.actionButton}>
                        Ver torneo
                    </Button>
                ) : isJoined ? (
                    <Button mode="outlined" onPress={onPress} style={styles.actionButton}>
                        Ver torneo
                    </Button>
                ) : (
                    <Button
                        mode="contained"
                        onPress={onJoin}
                        icon={isPrivate ? 'lock-outline' : undefined}
                        style={styles.actionButton}
                    >
                        {isPrivate ? 'Unirse con codigo' : 'Unirse'}
                    </Button>
                )}
            </View>

            {/* ─── Private code section — only for owners ───────────────────── */}
            {isOwned && isPrivate && accessCode ? (
                <View style={[styles.secretBox, { borderTopColor: theme.colors.outline + '66' }]}>
                    <Text style={[styles.secretLabel, { color: theme.colors.onSurfaceVariant }]}>
                        Codigo privado
                    </Text>
                    <Text style={[styles.secretCode, { color: theme.colors.onSurface }]}>
                        {accessCode}
                    </Text>
                    <View style={styles.secretActions}>
                        <Button
                            mode="outlined"
                            onPress={() => {
                                void handleCopyValue(accessCode, 'Codigo de acceso copiado.');
                            }}
                            style={styles.secretActionButton}
                        >
                            Copiar codigo
                        </Button>
                        <Button
                            mode="outlined"
                            onPress={() => {
                                void handleCopyValue(
                                    buildTournamentInviteMessage(tournament),
                                    'Invitacion copiada.',
                                );
                            }}
                            style={styles.secretActionButton}
                        >
                            Copiar invitacion
                        </Button>
                    </View>
                </View>
            ) : null}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: {
        paddingVertical: 14,
        gap: 14,
        borderBottomWidth: 1,
    },
    cardPressed: {
        opacity: 0.78,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 12,
    },
    cardHeaderCopy: {
        flex: 1,
        gap: 8,
    },
    cardEyebrow: {
        fontSize: 13,
        lineHeight: 18,
        fontWeight: '800',
        letterSpacing: 1.5,
        textTransform: 'uppercase',
    },
    cardTitle: {
        fontSize: 18,
        lineHeight: 25,
        fontWeight: '800',
    },
    badgeColumn: {
        alignItems: 'flex-end',
        gap: 8,
    },
    badge: {
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 6,
    },
    badgeLabel: {
        fontSize: 13,
        lineHeight: 18,
        fontWeight: '800',
    },
    cardDescription: {
        fontSize: 15,
        lineHeight: 22,
    },
    metaGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    metaCard: {
        width: '48%',
        paddingVertical: 8,
        gap: 4,
    },
    metaCardLeft: {
        paddingRight: 8,
    },
    metaCardRight: {
        paddingLeft: 8,
    },
    metaLabel: {
        fontSize: 13,
        lineHeight: 18,
        fontWeight: '700',
    },
    metaValue: {
        fontSize: 16,
        lineHeight: 22,
        fontWeight: '800',
    },
    chipRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    chip: {
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    chipLabel: {
        fontSize: 13,
        lineHeight: 18,
        fontWeight: '700',
    },
    cardActions: {
        flexDirection: 'row',
        gap: 10,
    },
    actionButton: {
        flex: 1,
        borderRadius: 999,
    },
    secretBox: {
        borderTopWidth: 1,
        paddingTop: 12,
        gap: 10,
    },
    secretLabel: {
        fontSize: 14,
        lineHeight: 18,
        fontWeight: '700',
    },
    secretCode: {
        fontSize: 28,
        lineHeight: 34,
        fontWeight: '800',
    },
    secretActions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    secretActionButton: {
        borderRadius: 14,
    },
});



