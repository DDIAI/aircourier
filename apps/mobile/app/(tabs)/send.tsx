import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { formatUsd } from '@aircourier/core';
import type { Request, Trip } from '@aircourier/client';
import { api } from '../../lib/api';
import { airport, dateLabel, stars } from '../../lib/format';
import { useAction, useLoad, useUser } from '../../lib/hooks';
import { Btn, Card, Chips, ErrorText, Muted, Row, Screen, Strong } from '../../lib/ui';

export default function RequestsScreen() {
  const user = useUser();
  const mine = useLoad(() => api.myRequests());
  const open = useLoad(() => api.openRequests());
  const trips = useLoad(async () => (await api.myTrips()).filter((t) => t.status === 'open'));
  const reload = () => { mine.reload(); open.reload(); trips.reload(); };
  useFocusEffect(useCallback(reload, [])); // eslint-disable-line react-hooks/exhaustive-deps

  const others = (open.data ?? []).filter((r) => r.buyer_id !== user?.id);
  return (
    <Screen title="Requests" onRefresh={reload}>
      <Btn title="Send an item" onPress={() => router.push('/new-request')} />
      {!!mine.data?.length && <Strong>Your requests</Strong>}
      {mine.data?.map((r) => (
        <Card key={r.id}>
          <Row><Strong>{r.item_name}</Strong><Muted>{r.status}</Muted></Row>
          <Muted>{airport(r.origin)} → {airport(r.destination)} · {formatUsd(r.item_value_cents)}</Muted>
        </Card>
      ))}
      <Strong>Items people need carried</Strong>
      <ErrorText>{open.error}</ErrorText>
      {!open.loading && !others.length && <Muted>No open requests right now.</Muted>}
      {others.map((r) => <CarryCard key={r.id} r={r} myTrips={trips.data ?? []} onAccepted={reload} />)}
    </Screen>
  );
}

function CarryCard({ r, myTrips, onAccepted }: { r: Request; myTrips: Trip[]; onAccepted: () => void }) {
  const fits = myTrips.filter((t) => t.origin === r.origin && t.destination === r.destination && (!r.needed_by || t.departs_on <= r.needed_by));
  const [picked, setPicked] = useState('');
  const tripId = picked || fits[0]?.id || '';
  const { busy, error, run } = useAction();
  return (
    <Card>
      <Row><Strong>{r.item_name}</Strong><Muted>{r.category}</Muted></Row>
      <Muted>{airport(r.origin)} → {airport(r.destination)}{r.needed_by ? ` · by ${dateLabel(r.needed_by)}` : ''}</Muted>
      <Muted>{formatUsd(r.item_value_cents)} · {Number(r.weight_kg)} kg · {r.buyer?.display_alias} · {stars(r.buyer?.rating_sum ?? 0, r.buyer?.rating_count ?? 0)}</Muted>
      {fits.length > 1 && <Chips options={fits.map((t) => ({ value: t.id, label: dateLabel(t.departs_on) }))} value={tripId} onChange={setPicked} />}
      {fits.length ? (
        <Btn title="Carry this" busy={busy} onPress={() => void run(async () => {
          const id = await api.acceptRequest(r.id, tripId);
          onAccepted();
          router.push({ pathname: '/order/[id]', params: { id } });
        })} />
      ) : <Muted>Post a trip on this route to carry it.</Muted>}
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
