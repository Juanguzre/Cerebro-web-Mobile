// components/tournaments/TournamentJoinDialog.tsx

import { useState } from 'react';
import { StyleSheet } from 'react-native';
import {
    Button,
    Dialog,
    Portal,
    Text,
    TextInput,
} from 'react-native-paper';

import { useAppTheme } from '@/constants/theme';

type TournamentJoinDialogProps = {
    visible: boolean;
    loading: boolean;
    onDismiss: () => void;
    onConfirm: (code: string) => Promise<boolean>;
};

export function TournamentJoinDialog({
    visible,
    loading,
    onDismiss,
    onConfirm,
}: TournamentJoinDialogProps) {
    const theme = useAppTheme();
    const [code, setCode] = useState('');
    const normalizedCode = code.trim().toUpperCase();

    async function handleConfirm() {
        const success = await onConfirm(normalizedCode);
        if (success) {
            setCode('');
        }
    }

    function handleDismiss() {
        if (loading) return;
        setCode('');
        onDismiss();
    }

    return (
        <Portal>
            <Dialog
                visible={visible}
                onDismiss={handleDismiss}
                style={[styles.dialog, { backgroundColor: theme.colors.surface }]}
            >
                <Dialog.Title>Entrar con codigo</Dialog.Title>
                <Dialog.Content style={styles.content}>
                    <Text
                        style={[styles.description, { color: theme.colors.onSurfaceVariant }]}
                    >
                        Escribe el codigo de acceso del torneo privado para unirte.
                    </Text>
                    <TextInput
                        mode="outlined"
                        label="Codigo de acceso"
                        value={normalizedCode}
                        onChangeText={(value) => setCode(value.toUpperCase())}
                        placeholder="Ej. ABC123"
                        autoCapitalize="characters"
                        autoCorrect={false}
                        maxLength={12}
                        editable={!loading}
                        returnKeyType="done"
                        style={styles.input}
                        outlineStyle={styles.inputOutline}
                        onSubmitEditing={() => { void handleConfirm(); }}
                    />
                </Dialog.Content>
                <Dialog.Actions>
                    <Button
                        onPress={handleDismiss}
                        disabled={loading}
                    >
                        Cancelar
                    </Button>
                    <Button
                        mode="contained"
                        onPress={() => { void handleConfirm(); }}
                        loading={loading}
                        disabled={loading || !normalizedCode}
                    >
                        Unirse
                    </Button>
                </Dialog.Actions>
            </Dialog>
        </Portal>
    );
}

const styles = StyleSheet.create({
    dialog: {
        borderRadius: 24,
    },
    content: {
        gap: 14,
    },
    description: {
        fontSize: 15,
        lineHeight: 22,
    },
    input: {
        backgroundColor: 'transparent',
    },
    inputOutline: {
        borderRadius: 18,
    },
});
