import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker, {
  DateTimePickerAndroid,
} from "@react-native-community/datetimepicker";
import { useNavigation } from "@react-navigation/native";
import * as Clipboard from "expo-clipboard";
import { useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import PagerView from "react-native-pager-view";
import {
  ActivityIndicator,
  Button,
  Menu,
  Modal,
  Portal,
  Switch,
  Text,
  TextInput,
} from "react-native-paper";

import { useAppTheme } from "@/constants/theme";
import { useAuth } from "@/context/AuthProvider";
import AuthRequiredPage from "@/pages/AuthRequiredPage";
import {
  apiClient,
  buildTournamentConfig,
  fromDateTimeLocal,
  getTournamentFormDefaults,
  normalizeTournamentFormType,
  parseTournamentDateValue,
  pvpBracketSizeOptions,
  pvpDifficultyOptions,
  resolveSerieVersionFromFormType,
  resolveTournamentPayloadType,
  serieBoardCountOptions,
  sudokuDifficultyOptions,
  toDateTimeLocal,
  tournamentFormTypeOptions,
  tournamentRecurrenceOptions,
  tournamentStateOptions,
  type TournamentFormValues,
} from "@/services";

type SelectOption = {
  value: string;
  label: string;
};

type SelectFieldProps = {
  label: string;
  value: string;
  options: readonly SelectOption[];
  menuKey: string;
  openMenu: string | null;
  disabled?: boolean;
  helperText?: string;
  onOpen: (menuKey: string) => void;
  onClose: () => void;
  onSelect: (value: string) => void;
};

type DateFieldKey = "fechaInicioLocal" | "fechaFinLocal";

type DateFieldProps = {
  label: string;
  value: Date;
  disabled?: boolean;
  onPress: () => void;
};

function SelectField({
  label,
  value,
  options,
  menuKey,
  openMenu,
  disabled = false,
  helperText = "",
  onOpen,
  onClose,
  onSelect,
}: SelectFieldProps) {
  const theme = useAppTheme();
  const currentOption =
    options.find((option) => option.value === value) || options[0];

  return (
    <View style={styles.fieldBlock}>
      <Text style={[styles.fieldLabel, { color: theme.colors.onSurface }]}>
        {label}
      </Text>

      <Menu
        visible={openMenu === menuKey}
        onDismiss={onClose}
        anchor={
          <Pressable
            onPress={() => {
              if (!disabled) {
                onOpen(menuKey);
              }
            }}
            style={[
              styles.selector,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.outline,
                opacity: disabled ? 0.6 : 1,
              },
            ]}
          >
            <Text
              style={[styles.selectorText, { color: theme.colors.onSurface }]}
            >
              {currentOption?.label || value}
            </Text>
            <MaterialCommunityIcons
              name="chevron-down"
              size={22}
              color={theme.colors.onSurfaceVariant}
            />
          </Pressable>
        }
      >
        {options.map((option) => (
          <Menu.Item
            key={`${menuKey}-${option.value}`}
            title={option.label}
            onPress={() => {
              onSelect(option.value);
              onClose();
            }}
          />
        ))}
      </Menu>

      {helperText ? (
        <Text
          style={[styles.helperText, { color: theme.colors.onSurfaceVariant }]}
        >
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

function StaticField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const theme = useAppTheme();

  return (
    <View style={styles.fieldBlock}>
      <Text style={[styles.fieldLabel, { color: theme.colors.onSurface }]}>
        {label}
      </Text>
      <View
        style={[
          styles.staticField,
          {
            backgroundColor: theme.dark
              ? "#363c47"
              : theme.colors.elevation.level2,
            borderColor: theme.colors.outline,
          },
        ]}
      >
        {typeof children === "string" ? (
          <Text style={[styles.staticText, { color: theme.colors.onSurface }]}>
            {children}
          </Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}

function formatDisplayDateTime(value: Date) {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}

function DateField({
  label,
  value,
  disabled = false,
  onPress,
}: DateFieldProps) {
  const theme = useAppTheme();

  return (
    <View style={styles.fieldBlock}>
      <Text style={[styles.fieldLabel, { color: theme.colors.onSurface }]}>
        {label}
      </Text>

      <Pressable
        onPress={() => {
          if (!disabled) {
            onPress();
          }
        }}
        style={[
          styles.selector,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.outline,
            opacity: disabled ? 0.6 : 1,
          },
        ]}
      >
        <Text style={[styles.selectorText, { color: theme.colors.onSurface }]}>
          {formatDisplayDateTime(value)}
        </Text>
        <MaterialCommunityIcons
          name="calendar-clock"
          size={22}
          color={theme.colors.onSurfaceVariant}
        />
      </Pressable>
    </View>
  );
}

export default function TournamentCreatePage() {
  const navigation = useNavigation();
  const theme = useAppTheme();
  const { isAuthenticated, isLoading, accessToken } = useAuth();
  const pagerRef = useRef<PagerView>(null);
  const currentStepRef = useRef(0);
  const [formData, setFormData] = useState<TournamentFormValues>(
    getTournamentFormDefaults(),
  );
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [createdAccessCode, setCreatedAccessCode] = useState("");
  const [copyButtonLabel, setCopyButtonLabel] = useState("Copiar codigo");
  const [iosPickerField, setIosPickerField] = useState<DateFieldKey | null>(null);
  const [iosPickerValue, setIosPickerValue] = useState<Date>(new Date());

  const currentFormType = normalizeTournamentFormType(formData.tipo);
  const currentType = resolveTournamentPayloadType(currentFormType);
  const currentSerieVersion =
    Number(
      resolveSerieVersionFromFormType(currentFormType, formData.serieVersion),
    ) === 2
      ? 2
      : 1;
  const currentSerieBoardCount = Number(formData.numeroTableros);

  const sectionTitle = useMemo(() => {
    if (currentType === "PVP") {
      return "Define el bracket PvP";
    }

    return "Define la serie oficial";
  }, [currentType]);

  const startDate =
    parseTournamentDateValue(formData.fechaInicioLocal, { kind: "schedule" }) ||
    new Date();
  const endDate =
    parseTournamentDateValue(formData.fechaFinLocal, { kind: "schedule" }) ||
    new Date();

  function setField<K extends keyof TournamentFormValues>(
    field: K,
    value: TournamentFormValues[K],
  ) {
    setFormData((current) => {
      if (field === "tipo") {
        const nextType = normalizeTournamentFormType(String(value));
        return {
          ...current,
          tipo: nextType,
          serieVersion: resolveSerieVersionFromFormType(
            nextType,
            current.serieVersion,
          ),
        };
      }

      return {
        ...current,
        [field]: value,
      };
    });
  }

  function updateDateField(field: DateFieldKey, nextDate: Date) {
    setField(field, toDateTimeLocal(nextDate.toISOString()));
  }

  function openAndroidDateTimePicker(field: DateFieldKey, currentValue: Date) {
    DateTimePickerAndroid.open({
      value: currentValue,
      mode: "date",
      is24Hour: true,
      onChange: (event, selectedDate) => {
        if (event.type !== "set" || !selectedDate) {
          return;
        }

        const nextDate = new Date(currentValue);
        nextDate.setFullYear(
          selectedDate.getFullYear(),
          selectedDate.getMonth(),
          selectedDate.getDate(),
        );

        DateTimePickerAndroid.open({
          value: nextDate,
          mode: "time",
          is24Hour: true,
          onChange: (timeEvent, selectedTime) => {
            if (timeEvent.type !== "set" || !selectedTime) {
              return;
            }

            const finalDate = new Date(nextDate);
            finalDate.setHours(
              selectedTime.getHours(),
              selectedTime.getMinutes(),
              0,
              0,
            );
            updateDateField(field, finalDate);
          },
        });
      },
    });
  }

  function openNativeDatePicker(field: DateFieldKey) {
    const currentValue =
      field === "fechaInicioLocal" ? startDate : endDate;

    if (Platform.OS === "android") {
      openAndroidDateTimePicker(field, currentValue);
      return;
    }

    if (Platform.OS === "ios") {
      setIosPickerField(field);
      setIosPickerValue(currentValue);
      return;
    }
  }

  function goToStep(step: number) {
    currentStepRef.current = step;
    pagerRef.current?.setPage(step);
  }

  function goToPreviousStep() {
    const previousStep = currentStepRef.current - 1;

    if (previousStep < 0) {
      return false;
    }

    goToStep(previousStep);
    return true;
  }

  async function handleSubmit() {
    if (!accessToken) {
      setErrorMessage("No hay sesion activa para crear el torneo.");
      return;
    }

    setErrorMessage("");

    const nombre = String(formData.nombre || "").trim();
    const descripcion = String(formData.descripcion || "").trim();
    const tournamentFormType = normalizeTournamentFormType(formData.tipo);
    const tournamentType = resolveTournamentPayloadType(tournamentFormType);

    if (!nombre) {
      setErrorMessage("El torneo necesita un nombre.");
      return;
    }

    if (!descripcion) {
      setErrorMessage("El torneo necesita una descripcion.");
      return;
    }

    if (tournamentType === "PVP") {
      const bracketSize = Number(formData.bracketSize);
      const difficultyKey = String(formData.difficultyKey || "").trim();

      if (![4, 8, 16].includes(bracketSize)) {
        setErrorMessage(
          "Debes seleccionar un bracket valido de 4, 8 o 16 jugadores.",
        );
        return;
      }

      if (!difficultyKey) {
        setErrorMessage("Debes seleccionar una dificultad PvP.");
        return;
      }
    } else {
      const serieVersion =
        Number(
          resolveSerieVersionFromFormType(
            tournamentFormType,
            formData.serieVersion,
          ),
        ) === 2
          ? 2
          : 1;
      const numeroTableros = Number(formData.numeroTableros);
      const dificultad = String(formData.dificultad || "").trim();
      const duracionMaximaMin = Number(formData.duracionMaximaMin);

      if (serieVersion === 2 && ![1, 6, 12, 18].includes(numeroTableros)) {
        setErrorMessage(
          "Debes escoger una serie valida de 1, 6, 12 o 18 tableros.",
        );
        return;
      }

      if (serieVersion === 2 && numeroTableros === 1 && !dificultad) {
        setErrorMessage(
          "Debes seleccionar una dificultad cuando la serie tiene un solo tablero.",
        );
        return;
      }

      if (
        serieVersion === 1 &&
        (!Number.isFinite(numeroTableros) || numeroTableros <= 0)
      ) {
        setErrorMessage(
          "Debes indicar un numero valido de tableros para la serie por tiempo.",
        );
        return;
      }

      if (serieVersion === 1 && !dificultad) {
        setErrorMessage(
          "Debes seleccionar una dificultad para la serie por tiempo.",
        );
        return;
      }

      if (
        serieVersion === 1 &&
        (!Number.isFinite(duracionMaximaMin) || duracionMaximaMin <= 0)
      ) {
        setErrorMessage(
          "Debes definir un tiempo maximo valido en minutos para la serie por tiempo.",
        );
        return;
      }
    }

    const fechaInicio = fromDateTimeLocal(formData.fechaInicioLocal);
    const fechaFin = fromDateTimeLocal(formData.fechaFinLocal);

    const parsedFechaInicio = parseTournamentDateValue(
      String(fechaInicio || ""),
      {
        kind: "schedule",
      },
    );
    const parsedFechaFin = parseTournamentDateValue(String(fechaFin || ""), {
      kind: "schedule",
    });

    if (!fechaInicio || !fechaFin || !parsedFechaInicio || !parsedFechaFin) {
      setErrorMessage("Las fechas del torneo no son validas.");
      return;
    }

    if (parsedFechaFin <= parsedFechaInicio) {
      setErrorMessage(
        "La fecha de fin debe ser posterior a la fecha de inicio.",
      );
      return;
    }

    const payload = {
      nombre,
      descripcion,
esPublico: Boolean(formData.esPublico),
      estado: String(formData.estado || "ACTIVO")
        .trim()
        .toUpperCase(),
      tipo: tournamentType,
      fechaInicio,
      fechaFin,
      recurrencia: String(formData.recurrencia || "NINGUNA")
        .trim()
        .toUpperCase(),
      configuracion: buildTournamentConfig(tournamentType, {
        serieVersion: resolveSerieVersionFromFormType(
          tournamentFormType,
          formData.serieVersion,
        ),
        numeroTableros: formData.numeroTableros,
        dificultad: formData.dificultad,
        duracionMaximaMin: formData.duracionMaximaMin,
        bracketMode: formData.bracketMode,
        bracketSize: formData.bracketSize,
        difficultyKey: formData.difficultyKey,
      }),
    };

    try {
      setSubmitting(true);
      const created = (await apiClient.createTournament(
        payload,
        accessToken,
      )) as Record<string, unknown>;
      const accessCode = String(created.codigoAcceso || "").trim();
      const createdId = String(created._id || "").trim();

      if (createdId) {
        try {
          await apiClient.updateTournamentState(
            createdId,
            { estado: "ACTIVO" },
            accessToken,
          );
        } catch {
          // El torneo se creo correctamente; la transicion de estado es opcional.
        }
      }

      setCopyButtonLabel("Copiar codigo");
      setCreatedAccessCode(accessCode || createdId);
      setFormData(getTournamentFormDefaults());
      setOpenMenu(null);
      goToStep(0);
    } catch (error) {
      setErrorMessage(
        error instanceof Error && error.message.trim()
          ? error.message
          : "No se pudo guardar el torneo.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyAccessCode() {
    if (!createdAccessCode) {
      return;
    }

    await Clipboard.setStringAsync(createdAccessCode);
    setCopyButtonLabel("Codigo copiado");
  }

  useEffect(() => {
    const unsubscribe = navigation.addListener("beforeRemove", (event) => {
      if (currentStepRef.current === 0) {
        return;
      }

      event.preventDefault();
      goToPreviousStep();
    });

    return unsubscribe;
  }, [navigation]);

  if (isLoading) {
    return (
      <View
        style={[
          styles.loadingScreen,
          { backgroundColor: theme.colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!isAuthenticated) {
    return (
      <AuthRequiredPage
        title="Debes iniciar sesion para crear un torneo."
        subtitle="Crea tu cuenta o inicia sesion para organizar competencias."
      />
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <View style={styles.content}>
        <PagerView
          ref={pagerRef}
          style={styles.pager}
          initialPage={0}
          scrollEnabled={false}
          onPageSelected={(event) => {
            currentStepRef.current = event.nativeEvent.position;
          }}
        >
          <ScrollView
            key="step-0"
            contentContainerStyle={styles.pageContent}
            showsVerticalScrollIndicator={false}
          >
            <View
              style={[
                styles.panel,
                styles.pageCard,
                styles.stepPanel,
                styles.heroPanel,
              ]}
            >
              <Text style={[styles.eyebrow, { color: theme.colors.primary }]}>
                NUEVO TORNEO
              </Text>
              <Text style={[styles.title, { color: theme.colors.onSurface }]}>
                Crea una competencia a tu medida
              </Text>

              <Button
                mode="contained"
                onPress={() => goToStep(1)}
                contentStyle={styles.primaryButtonContent}
                style={styles.primaryButton}
              >
                Empezar
              </Button>
            </View>
          </ScrollView>

          <ScrollView
            key="step-1"
            contentContainerStyle={styles.pageContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View
              style={[
                styles.panel,
                styles.pageCard,
                styles.stepPanel,
              ]}
            >
              <Text style={[styles.panelKicker, { color: theme.colors.primary }]}>
                DATOS BASE
              </Text>

              <TextInput
                mode="outlined"
                label="Nombre"
                value={formData.nombre}
                onChangeText={(value) => setField("nombre", value)}
                placeholder="Ej. Torneo relampago"
                disabled={submitting}
              />

              <SelectField
                label="Formato"
                value={formData.tipo}
                options={tournamentFormTypeOptions}
                menuKey="tipo"
                openMenu={openMenu}
                disabled={submitting}
                onOpen={setOpenMenu}
                onClose={() => setOpenMenu(null)}
                onSelect={(value) =>
                  setField("tipo", value as TournamentFormValues["tipo"])
                }
              />

              <TextInput
                mode="outlined"
                label="Descripcion"
                value={formData.descripcion}
                onChangeText={(value) => setField("descripcion", value)}
                placeholder="Describe la dinamica, premio o reglas del torneo."
                disabled={submitting}
                multiline
                numberOfLines={4}
              />

              <DateField
                label="Fecha de inicio"
                value={startDate}
                disabled={submitting}
                onPress={() => openNativeDatePicker("fechaInicioLocal")}
              />

              <DateField
                label="Fecha de fin"
                value={endDate}
                disabled={submitting}
                onPress={() => openNativeDatePicker("fechaFinLocal")}
              />

              <SelectField
                label="Recurrencia"
                value={formData.recurrencia}
                options={tournamentRecurrenceOptions}
                menuKey="recurrencia"
                openMenu={openMenu}
                disabled={submitting}
                onOpen={setOpenMenu}
                onClose={() => setOpenMenu(null)}
                onSelect={(value) => setField("recurrencia", value)}
              />

              <View style={styles.visibilityBlock}>
                <View style={styles.visibilityHeader}>
                  <Text
                    style={[styles.fieldLabel, { color: theme.colors.onSurface }]}
                  >
                    Visibilidad
                  </Text>
                  <Switch
                    value={formData.esPublico}
                    onValueChange={(value) => setField("esPublico", value)}
                    disabled={submitting}
                  />
                </View>
                <Text
                  style={[styles.visibilityLabel, { color: theme.colors.primary }]}
                >
                  {formData.esPublico ? "Torneo publico" : "Torneo privado"}
                </Text>
              </View>

              <Button
                mode="contained"
                onPress={() => goToStep(2)}
                disabled={submitting}
                contentStyle={styles.primaryButtonContent}
                style={styles.primaryButton}
              >
                Continuar
              </Button>
            </View>
          </ScrollView>

          <ScrollView
            key="step-2"
            contentContainerStyle={styles.pageContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View
              style={[
                styles.panel,
                styles.pageCard,
                styles.stepPanel,
              ]}
            >
              <Text style={[styles.panelKicker, { color: theme.colors.primary }]}>
                REGLAS BASE
              </Text>
              <Text style={[styles.panelTitle, { color: theme.colors.onSurface }]}>
                {sectionTitle}
              </Text>

              {currentType === "PVP" ? (
                <>
                  <SelectField
                    label="Dificultad PvP"
                    value={formData.difficultyKey}
                    options={pvpDifficultyOptions}
                    menuKey="difficultyKey"
                    openMenu={openMenu}
                    disabled={submitting}
                    onOpen={setOpenMenu}
                    onClose={() => setOpenMenu(null)}
                    onSelect={(value) => setField("difficultyKey", value)}
                  />

                  <SelectField
                    label="Cupos del bracket"
                    value={formData.bracketSize}
                    options={pvpBracketSizeOptions}
                    menuKey="bracketSize"
                    openMenu={openMenu}
                    disabled={submitting}
                    onOpen={setOpenMenu}
                    onClose={() => setOpenMenu(null)}
                    onSelect={(value) => setField("bracketSize", value)}
                  />

                  <StaticField label="Formato de llave">
                    Eliminacion simple
</StaticField>

                  <SelectField
                    label="Estado"
                    value={formData.estado}
                    options={tournamentStateOptions}
                    menuKey="estado"
                    openMenu={openMenu}
                    disabled={submitting}
                    onOpen={setOpenMenu}
                    onClose={() => setOpenMenu(null)}
                    onSelect={(value) =>
                      setField("estado", value as TournamentFormValues["estado"])
                    }
                  />

                  <StaticField label="Reglas fijas">
                    <View style={styles.stackCopy}>
                      <Text
                        style={[
                          styles.staticStrong,
                          { color: theme.colors.onSurface },
                        ]}
                      >
                        Esta fase prepara el torneo PvP.
                      </Text>
                      <Text
                        style={[
                          styles.staticText,
                          { color: theme.colors.onSurface },
                        ]}
                      >
                        Los brackets y cruces se activaran en el siguiente tramo.
                      </Text>
                    </View>
                  </StaticField>
                </>
              ) : currentSerieVersion === 1 ? (
                <>
                  <SelectField
                    label="Dificultad"
                    value={formData.dificultad}
                    options={sudokuDifficultyOptions.filter(
                      (option) => option.value,
                    )}
                    menuKey="dificultad"
                    openMenu={openMenu}
                    disabled={submitting}
                    onOpen={setOpenMenu}
                    onClose={() => setOpenMenu(null)}
                    onSelect={(value) => setField("dificultad", value)}
                  />

                  <TextInput
                    mode="outlined"
                    label="Numero de tableros"
                    value={formData.numeroTableros}
                    onChangeText={(value) => setField("numeroTableros", value)}
                    disabled={submitting}
                    keyboardType="number-pad"
                  />

                  <TextInput
                    mode="outlined"
                    label="Tiempo maximo (min)"
                    value={formData.duracionMaximaMin}
                    onChangeText={(value) => setField("duracionMaximaMin", value)}
                    disabled={submitting}
                    keyboardType="number-pad"
/>

                  <SelectField
                    label="Estado"
                    value={formData.estado}
                    options={tournamentStateOptions}
                    menuKey="estado"
                    openMenu={openMenu}
                    disabled={submitting}
                    onOpen={setOpenMenu}
                    onClose={() => setOpenMenu(null)}
                    onSelect={(value) =>
                      setField("estado", value as TournamentFormValues["estado"])
                    }
                  />

                  <StaticField label="Reglas fijas">
                    <View style={styles.stackCopy}>
                      <Text
                        style={[
                          styles.staticStrong,
                          { color: theme.colors.onSurface },
                        ]}
                      >
                        Todos juegan la misma serie oficial de Sudokus.
                      </Text>
                      <Text
                        style={[
                          styles.staticText,
                          { color: theme.colors.onSurface },
                        ]}
                      >
                        El puntaje final es la suma de los tableros que logres
                        completar.
                      </Text>
                      <Text
                        style={[
                          styles.staticText,
                          { color: theme.colors.onSurface },
                        ]}
                      >
                        Si el tiempo se acaba, conservas el puntaje acumulado hasta
                        ese momento.
                      </Text>
                    </View>
                  </StaticField>
                </>
              ) : (
                <>
                  <SelectField
                    label="Serie de tableros"
                    value={formData.numeroTableros}
                    options={serieBoardCountOptions}
                    menuKey="numeroTableros"
                    openMenu={openMenu}
                    disabled={submitting}
                    onOpen={setOpenMenu}
                    onClose={() => setOpenMenu(null)}
                    onSelect={(value) => setField("numeroTableros", value)}
                  />

                  {currentSerieBoardCount === 1 ? (
                    <SelectField
                      label="Dificultad"
                      value={formData.dificultad}
                      options={sudokuDifficultyOptions.filter(
                        (option) => option.value,
                      )}
                      menuKey="dificultad"
                      openMenu={openMenu}
                      disabled={submitting}
                      onOpen={setOpenMenu}
                      onClose={() => setOpenMenu(null)}
                      onSelect={(value) => setField("dificultad", value)}
                    />
                  ) : (
                    <StaticField label="Dificultad">
                      {currentSerieBoardCount === 18
                        ? "Ascendente: tres tableros por cada dificultad."
                        : currentSerieBoardCount === 12
                          ? "Ascendente: dos tableros por cada dificultad."
                          : "Ascendente: un tablero por cada dificultad."}
                    </StaticField>
)}

                  <SelectField
                    label="Estado"
                    value={formData.estado}
                    options={tournamentStateOptions}
                    menuKey="estado"
                    openMenu={openMenu}
                    disabled={submitting}
                    onOpen={setOpenMenu}
                    onClose={() => setOpenMenu(null)}
                    onSelect={(value) =>
                      setField("estado", value as TournamentFormValues["estado"])
                    }
                  />

                  <StaticField label="Reglas fijas">
                    <View style={styles.stackCopy}>
                      <Text
                        style={[
                          styles.staticStrong,
                          { color: theme.colors.onSurface },
                        ]}
                      >
                        Todos juegan la misma serie oficial de Sudokus.
                      </Text>
                      <Text
                        style={[
                          styles.staticText,
                          { color: theme.colors.onSurface },
                        ]}
                      >
                        1 tablero: eliges la dificultad manualmente.
                      </Text>
                      <Text
                        style={[
                          styles.staticText,
                          { color: theme.colors.onSurface },
                        ]}
                      >
                        6 tableros: una partida por cada dificultad.
                      </Text>
                      <Text
                        style={[
                          styles.staticText,
                          { color: theme.colors.onSurface },
                        ]}
                      >
                        12 tableros: dos partidas por cada dificultad.
                      </Text>
                      <Text
                        style={[
                          styles.staticText,
                          { color: theme.colors.onSurface },
                        ]}
                      >
                        18 tableros: tres partidas por cada dificultad.
                      </Text>
                      <Text
                        style={[
                          styles.staticText,
                          { color: theme.colors.onSurface },
                        ]}
                      >
                        Si dejas un reto inactivo por 45 minutos, queda en 0 y
                        avanza al siguiente.
                      </Text>
                    </View>
                  </StaticField>
                </>
              )}

              {errorMessage ? (
                <Text style={[styles.statusError, { color: theme.colors.error }]}>
                  {errorMessage}
                </Text>
              ) : null}

              <Button
                mode="contained"
                onPress={() => {
                  void handleSubmit();
                }}
                disabled={submitting}
                loading={submitting}
                contentStyle={styles.primaryButtonContent}
                style={styles.primaryButton}
              >
                {submitting ? "Finalizando..." : "Finalizar"}
              </Button>
            </View>
          </ScrollView>
        </PagerView>
      </View>

      {Platform.OS === "ios" && iosPickerField ? (
        <Portal>
          <Modal
            visible
            onDismiss={() => setIosPickerField(null)}
            contentContainerStyle={[
              styles.dateModal,
              {
                backgroundColor: theme.colors.surface,
              },
            ]}
          >
            <Text style={[styles.dateModalTitle, { color: theme.colors.onSurface }]}>
              {iosPickerField === "fechaInicioLocal"
                ? "Fecha de inicio"
                : "Fecha de fin"}
            </Text>

            <DateTimePicker
              value={iosPickerValue}
              mode="datetime"
              display="spinner"
              onChange={(_, selectedDate) => {
                if (selectedDate) {
                  setIosPickerValue(selectedDate);
                }
              }}
            />

            <View style={styles.dateModalActions}>
              <Button
                mode="text"
                onPress={() => setIosPickerField(null)}
              >
                Cancelar
              </Button>
              <Button
                mode="contained"
                onPress={() => {
                  updateDateField(iosPickerField, iosPickerValue);
                  setIosPickerField(null);
                }}
              >
                Guardar
              </Button>
            </View>
          </Modal>
        </Portal>
      ) : null}

      <Portal>
        <Modal
          visible={Boolean(createdAccessCode)}
          onDismiss={() => {
            setCreatedAccessCode("");
            setCopyButtonLabel("Copiar codigo");
          }}
          contentContainerStyle={styles.sheetContainer}
          style={styles.sheetOverlay}
        >
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.outline,
              },
            ]}
          >
            <View
              style={[
                styles.sheetHandle,
                { backgroundColor: theme.colors.onSurfaceVariant },
              ]}
            />

            <Text style={[styles.sheetTitle, { color: theme.colors.onSurface }]}>
              Torneo generado
            </Text>

            <Text style={[styles.sheetCode, { color: theme.colors.onSurface }]}>
              {createdAccessCode}
            </Text>

            <Button
              mode="contained"
              onPress={() => {
                void handleCopyAccessCode();
              }}
              contentStyle={styles.primaryButtonContent}
              style={styles.sheetButton}
            >
              {copyButtonLabel}
            </Button>
          </View>
        </Modal>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  screen: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  pager: {
    flex: 1,
  },
  pageContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingVertical: 24,
  },
  section: {
    gap: 8,
  },
  eyebrow: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "800",
    letterSpacing: 2.2,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "800",
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
  },
  panel: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  pageCard: {
    marginHorizontal: 20,
  },
  stepPanel: {
    backgroundColor: "transparent",
    borderWidth: 0,
  },
  heroPanel: {
    justifyContent: "space-between",
    minHeight: 320,
  },
  panelKicker: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800",
    letterSpacing: 1.6,
  },
  panelTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "800",
  },
  fieldBlock: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "700",
  },
  selector: {
    minHeight: 56,
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selectorText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
    paddingRight: 12,
  },
  helperText: {
    fontSize: 13,
    lineHeight: 18,
  },
  visibilityBlock: {
    gap: 8,
  },
  visibilityHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  visibilityLabel: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
  },
  dateModal: {
    marginHorizontal: 20,
    borderRadius: 22,
    padding: 18,
    gap: 14,
  },
  dateModalTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "800",
    textAlign: "center",
  },
  dateModalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
  },
  sheetOverlay: {
    justifyContent: "flex-end",
    margin: 0,
  },
  sheetContainer: {
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 28,
    alignItems: "center",
    gap: 18,
  },
  sheetHandle: {
    width: 56,
    height: 5,
    borderRadius: 999,
  },
  sheetTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "800",
    textAlign: "center",
  },
  sheetCode: {
    fontSize: 48,
    lineHeight: 54,
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: 1.2,
  },
  sheetButton: {
    width: "100%",
    borderRadius: 22,
  },
  staticField: {
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 6,
  },
  staticText: {
    fontSize: 14,
    lineHeight: 20,
  },
  staticStrong: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "800",
  },
  stackCopy: {
    gap: 6,
  },
  statusError: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
  },
  primaryButton: {
    borderRadius: 20,
  },
  primaryButtonContent: {
    minHeight: 54,
  },
  secondaryButton: {
    borderRadius: 20,
    borderWidth: 1.5,
  },
  secondaryButtonContent: {
    minHeight: 54,
  },
});
