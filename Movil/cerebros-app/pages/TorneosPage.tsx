import { useHeaderHeight } from "@react-navigation/elements";
import { useState } from "react";
import {
  Text as NativeText,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { SceneRendererProps, TabBar, TabView } from "react-native-tab-view";

import { TournamentCollectionPage } from "@/components/tournaments/TournamentCollectionPage";
import { useAppTheme } from "@/constants/theme";
import { useAuth } from "@/context/AuthProvider";
import AuthRequiredPage from "@/pages/AuthRequiredPage";

type TournamentsTabKey = "owned" | "explore";

type TournamentRoute = {
  key: TournamentsTabKey;
  title: string;
};

const tournamentRoutes: TournamentRoute[] = [
  { key: "owned", title: "Mis torneos" },
  { key: "explore", title: "Explorar" },
];

function TournamentsTabScene({ route }: { route: TournamentRoute }) {
  return <TournamentCollectionPage kind={route.key} />;
}

export default function TorneosPage() {
  const theme = useAppTheme();
  const headerHeight = useHeaderHeight();
  const layout = useWindowDimensions();
  const { isAuthenticated } = useAuth();
  const [tabIndex, setTabIndex] = useState(0);

  if (!isAuthenticated) {
    return (
      <AuthRequiredPage
        title="Debes iniciar sesion para ver torneos."
        subtitle="Crea tu cuenta o inicia sesion para acceder a esta seccion."
      />
    );
  }

  function renderScene({ route }: { route: TournamentRoute }) {
    return <TournamentsTabScene route={route} />;
  }

  function renderTabBar(
    props: SceneRendererProps & {
      navigationState: {
        index: number;
        routes: TournamentRoute[];
      };
    },
  ) {
    const tabOptions = Object.fromEntries(
      props.navigationState.routes.map((route) => [
        route.key,
        {
          label: ({ color }: { color: string }) => (
            <NativeText style={[styles.tabLabel, { color }]}>
              {route.title}
            </NativeText>
          ),
        },
      ]),
    );

    return (
      <TabBar
        {...props}
        activeColor={theme.colors.onSurface}
        inactiveColor={theme.colors.onSurfaceVariant}
        options={tabOptions}
        style={[
          styles.tabsBar,
          {
            backgroundColor: theme.colors.background,
            borderBottomColor: theme.colors.outline + "88",
          },
        ]}
        indicatorStyle={[
          styles.tabsIndicator,
          { backgroundColor: theme.colors.primary },
        ]}
        pressColor={theme.colors.primary + "14"}
      />
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <View
        style={[
          styles.content,
          {
            paddingTop: headerHeight + 12,
          },
        ]}
      >
        <TabView
          lazy
          navigationState={{ index: tabIndex, routes: tournamentRoutes }}
          renderScene={renderScene}
          renderTabBar={renderTabBar}
          onIndexChange={setTabIndex}
          initialLayout={{ width: layout.width }}
          style={styles.tabView}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  tabView: {
    flex: 1,
  },
  tabsBar: {
    elevation: 0,
    shadowOpacity: 0,
    borderBottomWidth: 1,
  },
  tabsIndicator: {
    height: 3,
    borderRadius: 999,
  },
  tabLabel: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "800",
    textTransform: "none",
  },
});
