// components/tournaments/TournamentSection.tsx

import { StyleSheet, View } from 'react-native';
import { Divider, Text } from 'react-native-paper';

import { TournamentCard } from '@/components/tournaments/TournamentCard';
import { useAppTheme } from '@/constants/theme';
import {
    canManageTournament,
    isOfficialTournament,
} from '@/domain/tournament/tournamentUtils';
import { type TournamentRecord } from '@/domain/tournament/types';
import { type SessionUser } from '@/services/apiServices';

type TournamentSectionProps = {
    title: string;
    rows: TournamentRecord[];
    user: SessionUser | null;
    emptyText?: string;
    onPress: (tournament: TournamentRecord) => void;
    onJoin: (tournament: TournamentRecord) => void;
};

export function TournamentSection({
    title,
    rows,
    user,
    emptyText,
    onPress,
    onJoin,
}: TournamentSectionProps) {
    const theme = useAppTheme();

    if (rows.length === 0 && !emptyText) return null;

    return (
        <View style={styles.section}>
            {/* ─── Section header ──────────────────────────────────────────── */}
            <View style={styles.sectionHeader}>
                <Text
                    style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}
                >
                    {title}
                </Text>
                <Divider
                    style={[
                        styles.sectionDivider,
                        { backgroundColor: theme.colors.outline + '55' },
                    ]}
                />
            </View>

            {/* ─── Empty state ─────────────────────────────────────────────── */}
            {rows.length === 0 && emptyText ? (
                <View style={styles.emptyBox}>
                    <Text
                        style={[styles.emptyText, { color: theme.colors.onSurfaceVariant }]}
                    >
                        {emptyText}
                    </Text>
                </View>
            ) : null}

            {/* ─── Cards ───────────────────────────────────────────────────── */}
            {rows.length > 0 ? (
                <View style={styles.cardList}>
                    {rows.map((tournament, index) => {
                        const id =
                            String(tournament._id ?? '') ||
                            String(tournament.id ?? '') ||
                            `tournament-${index}`;
                        const isOwned = canManageTournament(tournament, user);
                        const isJoined = tournament.inscrito === true;
                        const isOfficial = isOfficialTournament(tournament);

                        return (
                            <TournamentCard
                                key={id}
                                tournament={tournament}
                                user={user}
                                isOwned={isOwned}
                                isJoined={isJoined}
                                isOfficial={isOfficial}
                                onPress={() => onPress(tournament)}
                                onJoin={() => onJoin(tournament)}
                            />
                        );
                    })}
                </View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    section: {
        gap: 4,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 8,
    },
    sectionTitle: {
        fontSize: 13,
        lineHeight: 18,
        fontWeight: '800',
        letterSpacing: 1.4,
        textTransform: 'uppercase',
    },
    sectionDivider: {
        flex: 1,
        height: 1,
    },
    emptyBox: {
        paddingVertical: 16,
        paddingHorizontal: 4,
    },
    emptyText: {
        fontSize: 15,
        lineHeight: 22,
    },
    cardList: {
        gap: 0,
    },
});

