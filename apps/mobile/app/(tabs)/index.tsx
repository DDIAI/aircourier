import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { formatUsd } from '@aircourier/core';
import { api } from '../../lib/api';
import { airport, dateLabel, stars } from '../../lib/format';
import { useLoad } from '../../lib/hooks';
import { Btn, Card, ErrorText, Muted, Row, Screen, Strong } from '../../lib/ui';

export default function TripsScreen() {
  const trips = useLoad(() => api.openTrips());
  const mine = useLoad(() => api.myTrips());
  useFocusEffect(useCallback(() => { trips.reload(); mine.reload(); }, [trips.reload, mine.reload])); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Screen title="Upcoming trips" onRefresh={() => { trips.reload(); mine.reload(); }}>
      <Btn title="Post your trip" onPress={() => router.push('/new-trip')} />
      {!!mine.data?.length && <Strong>Your trips</Strong>}
      {mine.data?.map((t) => (
        <Card key={t.id}>
          <Row><Strong>{airport(t.origin)} → {airport(t.destination)}</Strong><Muted>{t.status}</Muted></Row>
          <Muted>{dateLabel(t.departs_on)} · {Number(t.used_kg)} of {Number(t.capacity_kg)} kg used</Muted>
        </Card>
      ))}
      <Strong>All open trips</Strong>
      <ErrorText>{trips.error}</ErrorText>
      {!trips.loading && !trips.data?.length && <Muted>No trips yet. Post a request and travellers on your route will see it.</Muted>}
      {trips.data?.map((t) => (
        <Card key={t.id}>
          <Row><Strong>{airport(t.origin)} → {airport(t.destination)}</Strong><Strong>{formatUsd(t.traveller_fee_cents)}</Strong></Row>
          <Muted>Departs {dateLabel(t.departs_on)} · {(Number(t.capacity_kg) - Number(t.used_kg)).toFixed(1)} kg spare</Muted>
          <Muted>{t.traveller?.display_alias} {t.traveller?.identity_status === 'verified' ? '· ID verified' : ''} · {stars(t.traveller?.rating_sum ?? 0, t.traveller?.rating_count ?? 0)}</Muted>
        </Card>
      ))}
    </Screen>
  );
}
