// Carte à partager en story (idée reprise de Strava, audit 30/11) : score de la course, ton équipe, tes km.
// Une image 1080 x 1920 dessinée en SVG, dans la DA Piste.
// Web : l'image est rendue dans un canvas puis partagée (Web Share) ou téléchargée.
// Android : react-native-view-shot photographie l'aperçu en PNG, expo-sharing ouvre le menu de partage.
// (1re version avec svg.toDataURL : ne répondait jamais sur l'APK, retour de Geoffrey 30/11)
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { useMemo, useRef, useState } from 'react';
import type { HostInstance } from 'react-native';
import { Image, Modal, PixelRatio, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { km } from '../lib/format';
import { C, F, FS, R, wide } from '../lib/theme';
import { universe } from '../lib/universes';
import { Button, ErrorText, Icon } from './ui';

export type ShareTeam = { team_id: string; team_name: string; team_color: string; total_m: number; rank: number };
export type ShareData = {
  courseName: string;
  modeLabel: string;
  ended: boolean;
  timeLeft?: string;
  teams: ShareTeam[];
  myTeamId?: string | null;
  myKm?: number; // en mètres
  pseudo?: string;
};

const SITE = 'go-ippo.netlify.app';
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Dans une image SVG, le web n'a pas la police chargée : on garde un repli très gras
const DISPLAY = Platform.OS === 'web' ? 'Archivo, Arial Black, Helvetica, sans-serif' : F.display;
const BODY = Platform.OS === 'web' ? 'Archivo, Helvetica, Arial, sans-serif' : F.body;

/** Coupe un nom trop long pour tenir sur la carte */
const cut = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

export function cardSvg(d: ShareData): string {
  const sorted = [...d.teams].sort((a, b) => a.rank - b.rank).slice(0, 4);
  const max = Math.max(1, ...sorted.map((t) => t.total_m));
  const mine = sorted.find((t) => t.team_id === d.myTeamId);
  const won = d.ended && mine && mine.rank === 1;
  const headline = !d.ended ? 'EN COURSE' : mine ? (won ? 'VICTOIRE' : 'REVANCHE') : 'RÉSULTAT';
  const sub = !d.ended
    ? `Fin dans ${d.timeLeft ?? ''}`
    : `${sorted[0]?.team_name ?? ''} remporte la course`;

  // bandes biaisées façon piste (tartan)
  const stripes = Array.from({ length: 14 }, (_, i) =>
    `<rect x="${-400 + i * 150}" y="-200" width="46" height="1400" fill="#F4EFE6" opacity="0.07" transform="rotate(24 540 380)"/>`).join('');

  const lanes = sorted.map((t, i) => {
    const y = 980 + i * 150;
    const w = Math.max(40, (t.total_m / max) * 820);
    const deep = universe(t.team_color).deep;
    const me = t.team_id === d.myTeamId;
    return `
      <rect x="60" y="${y}" width="960" height="126" fill="${me ? '#1C1C1A' : '#F8F7F3'}"/>
      <rect x="60" y="${y}" width="16" height="126" fill="${deep}"/>
      <text x="108" y="${y + 78}" font-family="${DISPLAY}" font-weight="900" font-size="64" fill="${me ? '#C7432C' : '#1C1C1A'}">${i + 1}</text>
      <text x="190" y="${y + 58}" font-family="${BODY}" font-weight="800" font-size="40" fill="${me ? '#F4EFE6' : '#1C1C1A'}">${esc(cut(t.team_name.toUpperCase(), 22))}${me ? '  (TOI)' : ''}</text>
      <text x="990" y="${y + 58}" text-anchor="end" font-family="${BODY}" font-weight="800" font-size="40" fill="${me ? '#F4EFE6' : '#1C1C1A'}">${km(t.total_m)} km</text>
      <rect x="190" y="${y + 84}" width="${w}" height="14" fill="${deep}"/>`;
  }).join('');

  const myBlock = d.myKm !== undefined && mine ? `
    <text x="60" y="1660" font-family="${BODY}" font-weight="700" font-size="34" fill="#6A6A62">${esc((d.pseudo ?? 'TOI').toUpperCase())}, MA PART</text>
    <text x="60" y="1760" font-family="${DISPLAY}" font-weight="900" font-size="120" letter-spacing="-5" fill="#1C1C1A">${km(d.myKm)}<tspan font-size="48" letter-spacing="0"> KM</tspan></text>`
    : sorted[0] ? `
    <text x="60" y="1660" font-family="${BODY}" font-weight="700" font-size="34" fill="#6A6A62">${d.ended ? 'VAINQUEUR' : 'EN TÊTE'}, ${esc(cut(sorted[0].team_name.toUpperCase(), 24))}</text>
    <text x="60" y="1760" font-family="${DISPLAY}" font-weight="900" font-size="120" letter-spacing="-5" fill="#1C1C1A">${km(sorted[0].total_m)}<tspan font-size="48" letter-spacing="0"> KM</tspan></text>` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">
  <rect width="1080" height="1920" fill="#EEEDE8"/>
  <rect width="1080" height="860" fill="#C7432C"/>
  <g>${stripes}</g>
  <text x="60" y="120" font-family="${DISPLAY}" font-weight="900" font-size="52" fill="#F4EFE6">GO IPPO</text>
  <text x="1020" y="120" text-anchor="end" font-family="${BODY}" font-weight="800" font-size="30" fill="#F4EFE6">${esc(d.modeLabel.toUpperCase())}</text>
  <text x="60" y="470" font-family="${DISPLAY}" font-weight="900" font-size="170" letter-spacing="-8" fill="#F4EFE6">${headline}</text>
  <text x="60" y="580" font-family="${BODY}" font-weight="800" font-size="46" fill="#F4EFE6">${esc(cut(d.courseName, 34))}</text>
  <text x="60" y="650" font-family="Georgia, serif" font-style="italic" font-size="44" fill="#F4EFE6">${esc(sub)}</text>
  <text x="60" y="930" font-family="${BODY}" font-weight="800" font-size="30" fill="#1C1C1A">CLASSEMENT</text>
  ${lanes}
  ${myBlock}
  <rect y="1820" width="1080" height="100" fill="#1C1C1A"/>
  <text x="60" y="1883" font-family="${BODY}" font-weight="800" font-size="32" fill="#F4EFE6">REJOINS LA COURSE</text>
  <text x="1020" y="1883" text-anchor="end" font-family="${BODY}" font-weight="700" font-size="32" fill="#C7432C">${SITE}</text>
</svg>`;
}

/** Web : SVG -> PNG via canvas */
async function svgToPngBlob(svg: string): Promise<Blob> {
  const img = new window.Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1920;
  canvas.getContext('2d')!.drawImage(img, 0, 0);
  return new Promise((ok, ko) => canvas.toBlob((b) => (b ? ok(b) : ko(new Error('Image impossible à créer'))), 'image/png'));
}

/** Bouton « Partager » + aperçu de la carte */
export function ShareCardButton({ data, label = 'Partager le score' }: { data: ShareData; label?: string }) {
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const svg = useMemo(() => cardSvg(data), [data]);
  const ref = useRef<HostInstance>(null);
  const text = `${data.courseName} sur Go Ippo. Rejoins la course : https://${SITE}`;

  async function share() {
    setErr(null);
    try {
      if (Platform.OS === 'web') {
        const blob = await svgToPngBlob(svg);
        const file = new window.File([blob], 'go-ippo.png', { type: 'image/png' });
        const nav = navigator as Navigator & { canShare?: (d: object) => boolean };
        if (nav.canShare?.({ files: [file] })) { await nav.share({ files: [file], text }); return; }
        // pas de partage natif (ordinateur) : on télécharge l'image
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'go-ippo.png'; a.click();
        return;
      }
      // image de 1080 x 1920 pixels réels, quelle que soit la densité de l'écran
      const ratio = PixelRatio.get();
      const capture = captureRef(ref as never, { format: 'png', quality: 1, result: 'tmpfile', width: 1080 / ratio, height: 1920 / ratio });
      const uri = await Promise.race([
        capture,
        new Promise<never>((_, ko) => setTimeout(() => ko(new Error('La capture de l\'image ne répond pas.')), 8000)),
      ]);
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Partager le score' });
      else await Share.share({ message: text });
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return; // partage annulé par l'utilisateur
      // on affiche la vraie raison (pour pouvoir corriger), puis on propose au moins le texte et le lien
      setErr(`Image non partagée : ${(e as Error)?.message ?? e}`);
      try { await Share.share({ message: text }); } catch { /* rien de plus à faire */ }
    }
  }

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => setOpen(true)} style={s.open}>
        <Icon name="share" size={18} />
        <Text style={s.openText}>{label.toUpperCase()}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={s.backdrop}>
          <View style={s.sheet}>
            <View style={s.preview}>
              {Platform.OS === 'web'
                ? <Image source={{ uri: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` }} style={s.img} accessibilityLabel="Aperçu de la carte à partager" />
                : (
                  // collapsable={false} : sinon Android peut supprimer cette vue et il n'y a plus rien à capturer
                  <View ref={ref} collapsable={false} style={{ backgroundColor: C.bg }}>
                    <SvgXml xml={svg} width={s.img.width} height={s.img.height} />
                  </View>
                )}
            </View>
            {err ? <ErrorText>{err}</ErrorText> : null}
            {/* actions en bas, à portée de pouce */}
            <View style={{ gap: 10, width: '100%' }}>
              <Button label="Partager" color={C.accent} onPress={share} />
              <Button label="Fermer" variant="ghost" color={C.cream} onPress={() => setOpen(false)} />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  open: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, borderRadius: R.pill, borderWidth: 1.5, borderColor: C.text, paddingHorizontal: 18, alignSelf: 'flex-start', marginTop: 14 },
  openText: { fontFamily: F.body, fontWeight: '800', fontSize: FS.btn, letterSpacing: 0.4, color: C.text, ...wide(115) },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(28,28,26,0.92)', alignItems: 'center', justifyContent: 'flex-end', padding: 20, paddingBottom: 34 },
  sheet: { width: '100%', maxWidth: 380, alignItems: 'center', gap: 16 },
  preview: { borderRadius: R.card, overflow: 'hidden' },
  img: { width: 270, height: 480 },
});
