import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { NEXT_STEP, STATUS_LABEL, roleIn } from '@aircourier/client';
import { api } from '../../lib/api';
import { airport } from '../../lib/format';
import { useLoad, useUser } from '../../lib/hooks';
import { Card, ErrorText, Muted, Row, Screen, Strong } from '../../lib/ui';

export default function OrdersScreen() {
  const user = useUser();
  const orders = useLoad(() => api.myOrders());
  useFocusEffect(useCallback(() => orders.reload(), [orders.reload])); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Screen title="Your orders" onRefresh={orders.reload}>
      <ErrorText>{orders.error}</ErrorText>
      {!orders.loading && !orders.data?.length && <Muted>No orders yet.</Muted>}
      {user && orders.data?.map((o) => {
        const role = roleIn(o, user.id)!;
        return (
          <Card key={o.id} onPress={() => router.push({ pathname: '/order/[id]', params: { id: o.id } })}>
            <Row><Strong>{o.request?.item_name}</Strong><Muted>{STATUS_LABEL[o.status]}</Muted></Row>
            <Muted>{role === 'buyer' ? `Carried by ${o.traveller?.display_alias}` : `For ${o.buyer?.display_alias}`} · {airport(o.trip?.origin ?? '')} → {airport(o.trip?.destination ?? '')}</Muted>
            <Muted>{NEXT_STEP[o.status][role]}</Muted>
          </Card>
        );
      })}
    </Screen>
  );
}
