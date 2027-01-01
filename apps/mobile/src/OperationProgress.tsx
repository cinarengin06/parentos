import { useEffect, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Text, View } from "react-native";

type Props = {
  label: string;
  status: string;
  accent: string;
  ink: string;
  muted: string;
  surface: string;
  track: string;
  progress?: number;
  stages?: readonly string[];
  stage?: number;
  large?: boolean;
};

export function OperationProgress({ label, status, accent, ink, muted, surface, track, progress, stages, stage, large = false }: Props) {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (live) setReduced(value); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => { live = false; sub.remove(); };
  }, []);
  const percent = typeof progress === "number" && Number.isFinite(progress) ?
    Math.max(0, Math.min(100, Math.round(progress))) : undefined;
  return <View
    accessibilityLiveRegion="polite"
    accessibilityRole="progressbar"
    accessibilityLabel={label}
    accessibilityValue={percent === undefined ? { text: label } : { min: 0, max: 100, now: percent }}
    style={{ width: "100%", minHeight: large ? 244 : 168, padding: 20, borderRadius: 24,
      alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: surface }}>
    <View accessible={false} style={{ width: large ? 96 : 66, height: large ? 96 : 66,
      borderRadius: 60, alignItems: "center", justifyContent: "center", backgroundColor: track }}>
      {reduced ? <Text style={{ color: accent, fontSize: 26 }}>…</Text> :
        <ActivityIndicator size="large" color={accent} />}
    </View>
    <Text style={{ color: ink, fontSize: 18, fontWeight: "700", textAlign: "center" }}>{label}</Text>
    {percent !== undefined ? <>
      <Text style={{ color: ink, fontSize: 26, fontWeight: "700", fontVariant: ["tabular-nums"] }}>%{percent}</Text>
      <View style={{ height: 8, width: "100%", borderRadius: 6, overflow: "hidden", backgroundColor: track }}>
        <View style={{ width: `${percent}%`, height: "100%", backgroundColor: accent, borderRadius: 6 }} />
      </View>
    </> : !!stages?.length && stage !== undefined ? <>
      <View style={{ flexDirection: "row", gap: 5, width: "100%" }}>
        {stages.map((_, i) => <View key={i} style={{ flex: 1, height: 6, borderRadius: 4,
          backgroundColor: i < stage ? accent : track, borderWidth: i === stage ? 1 : 0, borderColor: accent }} />)}
      </View>
      {stages.map((text, i) => <View key={i} style={{ flexDirection: "row", gap: 8, width: "100%", alignItems: "center" }}>
        <Text style={{ color: i <= stage ? ink : muted, fontWeight: "700" }}>{i < stage ? "✓" : i === stage ? "●" : "○"}</Text>
        <Text style={{ flex: 1, color: i <= stage ? ink : muted, fontSize: 13 }}>{text}</Text>
      </View>)}
    </> : <Text style={{ color: muted, textAlign: "center", fontSize: 13 }}>{status}</Text>}
  </View>;
}

/** A percent is displayed only when the underlying upload callback reports one. */
export function reportedPercent(label: string): number | undefined {
  const hit = label.match(/(?:%\s*(\d{1,3})|(\d{1,3})\s*%)/);
  if (!hit) return undefined;
  const n = Number(hit[1] ?? hit[2]);
  return n >= 0 && n <= 100 ? n : undefined;
}
