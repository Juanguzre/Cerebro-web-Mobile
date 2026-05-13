import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import { useHeaderHeight } from "@react-navigation/elements";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Button, Text } from "react-native-paper";

import { useAppTheme } from "@/constants/theme";
import { useAuth } from "@/context";
import { useAppStyles } from "@/hooks/useAppStyles";
import AuthRequiredPage from "@/pages/AuthRequiredPage";
import { appRoutes } from "@/routes";

export default function TorneosPage() {
  const router = useRouter();
  const theme = useAppTheme();
  const ui = useAppStyles();
  const headerHeight = useHeaderHeight();
  const { isAuthenticated } = useAuth();
  const secondaryCardBackground = theme.dark ? "#31363f" : "#ffffff";

  if (!isAuthenticated) {
    return (
      <AuthRequiredPage
        title="Debes iniciar sesion para ver torneos."
        subtitle="Crea tu cuenta o inicia sesion para acceder a esta seccion."
      />
    );
  }

  return (
    <LinearGradient
      colors={ui.gradientColors}
      locations={ui.gradientLocations}
      start={ui.gradientStart}
      end={ui.gradientEnd}
      style={ui.screenStyle}
    >
      <View
        style={[
          styles.content,
          {
            paddingTop: headerHeight + 12,
            paddingBottom: headerHeight + 12,
          },
        ]}
      >
        <Pressable
          onPress={() => router.push(appRoutes.tournamentCreate)}
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.primary,
              borderRadius: theme.roundness,
            },
          ]}
        >
          <View style={styles.copyBlock}>
            <Text style={styles.primaryCardTitle}>Organiza</Text>
            <Text style={styles.primaryCardDescription}>
              Crea y organiza torneos
            </Text>
          </View>
          <MaterialCommunityIcons name="plus" size={36} color="#ffffff" />
        </Pressable>

        <Pressable
          style={[
            styles.card,
            {
              backgroundColor: secondaryCardBackground,
              borderRadius: theme.roundness,
            },
          ]}
        >
          <View style={styles.copyBlock}>
            <Text
              style={[styles.primaryCardTitle, { color: theme.colors.primary }]}
            >
              Únete
            </Text>
            <Text
              style={[
                styles.primaryCardDescription,
                { color: theme.colors.primary },
              ]}
            >
              Entra con un codigo de acceso aqui
            </Text>
          </View>
          <MaterialCommunityIcons
            name="chevron-right"
            size={36}
            color={theme.colors.primary}
          />
        </Pressable>

        <View style={styles.shortcutsRow}>
          <Pressable
            style={[
              styles.shortcutButton,
              {
                backgroundColor: secondaryCardBackground,
                borderRadius: theme.roundness,
              },
            ]}
          >
            <MaterialIcons
              name="edit-document"
              size={28}
              color={theme.colors.primary}
            />
            <Text
              style={[styles.shortcutLabel, { color: theme.colors.primary }]}
            >
              Torneos Inscritos
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.shortcutButton,
              {
                backgroundColor: secondaryCardBackground,
                borderRadius: theme.roundness,
              },
            ]}
          >
            <MaterialIcons
              name="emoji-events"
              size={28}
              color={theme.colors.primary}
            />
            <Text
              style={[styles.shortcutLabel, { color: theme.colors.primary }]}
            >
              Mis Torneos
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.shortcutButton,
              {
                backgroundColor: secondaryCardBackground,
                borderRadius: theme.roundness,
              },
            ]}
          >
            <MaterialIcons
              name="explore"
              size={28}
              color={theme.colors.primary}
            />
            <Text
              style={[styles.shortcutLabel, { color: theme.colors.primary }]}
            >
              Explorar
            </Text>
          </Pressable>
        </View>

        <Button
          mode="contained"
          icon="arrow-right"
          onPress={() => router.push(appRoutes.tournamentStats)}
          labelStyle={styles.tournamentStatsButtonLabel}
          contentStyle={styles.tournamentStatsButtonContent}
          style={styles.tournamentStatsButton}
        >
          Stats de torneos
        </Button>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 18,
  },
  introText: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
  },
  card: {
    minHeight: 140,
    width: "100%",
    paddingHorizontal: 20,
    paddingVertical: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    elevation: 4,
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.12,
    shadowRadius: 12,
  },
  copyBlock: {
    flex: 1,
    gap: 10,
  },
  shortcutsRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
  },
  shortcutButton: {
    flex: 1,
    minHeight: 112,
    paddingHorizontal: 10,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    elevation: 2,
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  shortcutLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  tournamentStatsButton: {
    borderRadius: 28,
  },
  tournamentStatsButtonLabel: {
    fontWeight: "700",
    textTransform: "none",
  },
  tournamentStatsButtonContent: {
    minHeight: 54,
    flexDirection: "row-reverse",
  },
  primaryCardTitle: {
    color: "#ffffff",
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "800",
  },
  primaryCardDescription: {
    color: "#ffffff",
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500",
  },
  description: {
    fontSize: 16,
    lineHeight: 24,
  },
});
