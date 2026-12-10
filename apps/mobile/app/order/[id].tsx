import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { formatUsd } from '@aircourier/core';
import { NEXT_STEP, STATUS_LABEL, roleIn, type Order } from '@aircourier/client';
import { api } from '../../lib/api';
import { airport, dateLabel } from '../../lib/format';
import { useAction, useLoad, useUser } from '../../lib/hooks';
import { Btn, Card, ErrorText, Field, Muted, Row, Screen, Strong, colors, s } from '../../lib/ui';

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useUser();
  const order = useLoad(() => api.order(id), [id]);
  const msgs = useLoad(() => api.messages(id), [id]);
  useEffect(() => api.watchOrder(id, (w) => (w === 'order' ? order.reload() : msgs.reload())), [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const o = order.data;
  if (!o || !user) return <Screen><ErrorText>{order.error}</ErrorText><Muted>Loading…</Muted></Screen>;
  const role = roleIn(o, user.id);
  if (!role) return <Screen><ErrorText>You are not part of this order.</ErrorText></Screen>;

  return (
    <Screen onRefresh={() => { order.reload(); msgs.reload(); }}>
      <Card>
        <Row><Strong>{o.request?.item_name}</Strong><Muted>{STATUS_LABEL[o.status]}</Muted></Row>
        <Muted>{airport(o.trip?.origin ?? '')} → {airport(o.trip?.destination ?? '')} · departs {o.trip ? dateLabel(o.trip.departs_on) : ''}</Muted>
        <Muted>{role === 'buyer' ? `Traveller: ${o.traveller?.display_alias}` : `Buyer: ${o.buyer?.display_alias}`}</Muted>
      </Card>
      <View style={{ backgroundColor: colors.brandSoft, borderRadius: 10, padding: 12 }}>
        <Text style={{ color: colors.ink }}>{NEXT_STEP[o.status][role]}</Text>
      </View>
      <Actions o={o} role={role} onDone={order.reload} />
      <Card>
        <Row><Muted>Traveller fee</Muted><Muted>{formatUsd(o.traveller_fee_cents)}</Muted></Row>
        {role === 'buyer' && <Row><Muted>Service fee</Muted><Muted>{formatUsd(o.platform_fee_cents)}</Muted></Row>}
        {role === 'buyer' && <Row><Strong>Total</Strong><Strong>{formatUsd(o.buyer_total_cents)}</Strong></Row>}
      </Card>
      <Strong>Messages</Strong>
      {msgs.data?.map((m) => (
        <View key={m.id} style={{ alignSelf: m.sender_id === user.id ? 'flex-end' : 'flex-start', maxWidth: '80%', borderRadius: 12, padding: 10, backgroundColor: m.sender_id === user.id ? colors.brand : '#f1f5f9' }}>
          <Text style={{ color: m.sender_id === user.id ? '#fff' : colors.ink }}>{m.body}</Text>
        </View>
      ))}
      <Composer orderId={o.id} onSent={msgs.reload} />
    </Screen>
  );
}

function Composer({ orderId, onSent }: { orderId: string; onSent: () => void }) {
  const [body, setBody] = useState('');
  const { busy, error, run } = useAction();
  return (
    <>
      <Field label="Message" value={body} onChangeText={setBody} maxLength={2000} />
      <Btn title="Send" variant="secondary" busy={busy} disabled={!body.trim()} onPress={() => void run(async () => { await api.sendMessage(orderId, body.trim()); setBody(''); onSent(); })} />
      <ErrorText>{error}</ErrorText>
    </>
  );
}

function Actions({ o, role, onDone }: { o: Order; role: 'buyer' | 'traveller'; onDone: () => void }) {
  const act = useAction();
  const [tracking, setTracking] = useState('');
  const [code, setCode] = useState('');
  const [shownCode, setShownCode] = useState<string>();
  const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [reason, setReason] = useState('');
  const address = useLoad(() => (role === 'buyer' && o.status === 'paid' ? api.tripAddress(o.trip_id) : Promise.resolve(null)), [o.trip_id, o.status]);
  const go = (fn: () => Promise<unknown>) => void act.run(async () => { await fn(); onDone(); });

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return Alert.alert('Camera access is needed to photograph the item.');
    const r = await ImagePicker.launchCameraAsync({ quality: 0.6 });
    if (!r.canceled) setPhotos((p) => [...p, ...r.assets]);
  };

  return (
    <View style={{ gap: 10 }}>
      {role === 'buyer' && (o.status === 'matched' || o.status === 'payment_pending') && (
        <Btn title={`Pay ${formatUsd(o.buyer_total_cents)}`} busy={act.busy} onPress={() => go(async () => {
          await WebBrowser.openBrowserAsync((await api.pay(o.id)).url);
        })} />
      )}
      {role === 'buyer' && o.status === 'paid' && (
        <>
          {address.data && <Card><Strong>Ship your item to</Strong><Muted>{address.data}</Muted></Card>}
          <Field label="Retailer tracking number" value={tracking} onChangeText={setTracking} autoCapitalize="characters" />
          <Btn title="I've shipped it" busy={act.busy} disabled={!tracking.trim()} onPress={() => go(() => api.advance(o.id, 'shipped_to_traveller', { tracking: tracking.trim() }))} />
        </>
      )}
      {role === 'buyer' && ['paid', 'shipped_to_traveller', 'traveller_received', 'in_transit'].includes(o.status) && (
        <Card>
          <Strong>Your handover code</Strong>
          <Muted>Give it to the traveller only when the item is in your hands.</Muted>
          {shownCode ? <Text style={{ fontSize: 30, letterSpacing: 6, fontWeight: '700' }}>{shownCode}</Text> :
            <Btn title="Show code" variant="secondary" onPress={() => void act.run(async () => setShownCode((await api.handoverCode(o.id)).code))} />}
        </Card>
      )}
      {role === 'traveller' && o.status === 'shipped_to_traveller' && (
        <View style={s.note}>
          <Text style={s.label}>When the item arrives</Text>
          <Muted>Open it, check it against the receipt and description, and photograph it. Refuse anything on the prohibited list. You will declare it at customs as goods carried for someone else.</Muted>
          <Btn title={`Take photo (${photos.length})`} variant="secondary" onPress={() => void takePhoto()} />
          <Btn title={confirmed ? '✓ I inspected it and will declare it' : 'I inspected it and will declare it'} variant="secondary" onPress={() => setConfirmed(!confirmed)} />
          <Btn title="Confirm I have it" busy={act.busy} disabled={!photos.length || !confirmed} onPress={() => go(async () => {
            const paths: string[] = [];
            for (const p of photos) {
              const buf = await (await fetch(p.uri)).arrayBuffer();
              paths.push(await api.uploadEvidence(o.id, buf, 'jpg', p.mimeType ?? 'image/jpeg'));
            }
            await api.recordDeclaration(o.id, paths);
            await api.advance(o.id, 'traveller_received');
          })} />
        </View>
      )}
      {role === 'traveller' && o.status === 'traveller_received' && (
        <Btn title="I'm travelling with it" busy={act.busy} onPress={() => go(() => api.advance(o.id, 'in_transit'))} />
      )}
      {role === 'traveller' && o.status === 'in_transit' && (
        <>
          <Field label="Buyer's 6-digit code" keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} />
          <Btn title="Hand over" busy={act.busy} disabled={code.length !== 6} onPress={() => go(() => api.advance(o.id, 'delivered', { handoverCode: code }))} />
          <Field label="Or: local post tracking number" value={tracking} onChangeText={setTracking} autoCapitalize="characters" />
          <Btn title="I posted it" variant="secondary" disabled={!tracking.trim()} onPress={() => go(() => api.advance(o.id, 'posted_locally', { tracking: tracking.trim() }))} />
        </>
      )}
      {role === 'buyer' && o.status === 'posted_locally' && (
        <Btn title="It arrived" busy={act.busy} onPress={() => go(() => api.advance(o.id, 'delivered'))} />
      )}
      {role === 'buyer' && o.status === 'delivered' && (
        <Btn title="All good, release payment" busy={act.busy} onPress={() => go(() => api.confirmAndRelease(o.id))} />
      )}
      {o.status === 'completed' && <Rate orderId={o.id} />}
      {(['matched', 'payment_pending', 'paid'].includes(o.status) || (role === 'traveller' && o.status === 'shipped_to_traveller')) && (
        <Btn title="Cancel order" variant="secondary" onPress={() => Alert.alert('Cancel this order?', 'Refunds follow the cancellation policy.', [
          { text: 'Keep it', style: 'cancel' },
          { text: 'Cancel order', style: 'destructive', onPress: () => go(() => api.cancelOrder(o.id)) },
        ])} />
      )}
      {['paid', 'shipped_to_traveller', 'traveller_received', 'in_transit', 'posted_locally', 'delivered'].includes(o.status) && (
        disputeOpen ? (
          <>
            <Field label="What went wrong?" hint="Payment is frozen while our team reviews it." multiline value={reason} onChangeText={setReason} />
            <Btn title="Open dispute" variant="danger" busy={act.busy} disabled={reason.trim().length < 10} onPress={() => go(() => api.openDispute(o.id, reason.trim()))} />
          </>
        ) : <Btn title="Report a problem" variant="danger" onPress={() => setDisputeOpen(true)} />
      )}
      <ErrorText>{act.error}</ErrorText>
    </View>
  );
}

function Rate({ orderId }: { orderId: string }) {
  const mine = useLoad(() => api.myReviewFor(orderId), [orderId]);
  const [stars, setStars] = useState(5);
  const { busy, error, run } = useAction();
  if (mine.loading) return null;
  if (mine.data) return <Muted>Thanks for rating. Ratings appear once you both have rated, or after 14 days.</Muted>;
  return (
    <Card>
      <Strong>How did it go?</Strong>
      <Row>
        {[1, 2, 3, 4, 5].map((n) => (
          <Text key={n} onPress={() => setStars(n)} style={{ fontSize: 32, color: n <= stars ? '#f59e0b' : '#cbd5e1' }} accessibilityLabel={`${n} stars`}>★</Text>
        ))}
      </Row>
      <Btn title="Submit rating" busy={busy} onPress={() => void run(async () => { await api.submitReview(orderId, stars); mine.reload(); })} />
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
