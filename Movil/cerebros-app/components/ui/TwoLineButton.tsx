// components/ui/TwoLineButton.tsx

import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

type TwoLineButtonProps = {
    onPress: () => void;
    icon: string;
    title: string;
    subtitle: string;
    mode?: 'contained' | 'outlined';
    disabled?: boolean;
};

export function TwoLineButton({
    onPress,
    icon,
    title,
    subtitle,
    mode = 'contained',
    disabled = false,
}: TwoLineButtonProps) {
    const theme = useTheme();

    const isContained = mode === 'contained';
    const backgroundColor = isContained ? theme.colors.primary : 'transparent';
    const textColor = isContained ? theme.colors.onPrimary : theme.colors.primary;
    const borderColor = theme.colors.primary;

    return (
        <Pressable
            onPress={disabled ? undefined : onPress}
            accessibilityRole="button"
            style={({ pressed }) => [
                styles.button,
                {
                    backgroundColor,
                    borderColor,
                    borderWidth: isContained ? 0 : 1,
                    opacity: disabled ? 0.48 : pressed ? 0.85 : 1,
                },
            ]}
        >
            <MaterialCommunityIcons
                name={icon as any}
                size={18}
                color={textColor}
                style={styles.icon}
            />
            <View style={styles.textWrap}>
                <Text
                    variant="labelLarge"
                    style={[styles.title, { color: textColor }]}
                >
                    {title}
                </Text>
                <Text
                    variant="labelSmall"
                    style={[styles.subtitle, { color: textColor }]}
                >
                    {subtitle}
                </Text>
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        width: '100%',
        borderRadius: 999,
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
        gap: 8,
    },
    icon: {
        marginRight: 4,
    },
    textWrap: {
        alignItems: 'center',
        gap: 2,
    },
    title: {
        fontWeight: '700',
    },
    subtitle: {
        opacity: 0.85,
        letterSpacing: 0.2,
    },
});
