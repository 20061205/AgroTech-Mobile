import { useMutation } from '@apollo/client/react';
import { router } from 'expo-router';
import { useState } from 'react';

import type { MapPoint } from '@/components/map/types';
import { AppText, Button, InlineMessage, Screen, TextField } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { requestId } from '@/lib/request-id';

import { LocationPicker } from '../components/LocationPicker';
import { CREATE_LISTING } from '../operations';

const emptyForm = { title: '', cropType: '', description: '', price: '', quantity: '', address: '' };

export function NewListingScreen() {
  const [form, setForm] = useState(emptyForm);
  const [location, setLocation] = useState<MapPoint | null>(null);
  const [error, setError] = useState('');
  const [createListing, { loading }] = useMutation(CREATE_LISTING, { refetchQueries: ['Listings'], awaitRefetchQueries: true });
  const update = (key: keyof typeof emptyForm) => (value: string) => setForm(current => ({ ...current, [key]: value }));

  async function publish() {
    setError('');
    try {
      await createListing({
        variables: {
          input: {
            title: form.title,
            cropType: form.cropType,
            description: form.description,
            pricePerKg: Number(form.price),
            quantityKg: Number(form.quantity),
            unit: 'kg',
            address: form.address || null,
            location,
            clientMutationId: requestId(),
          },
        },
      });
      router.back();
    } catch (e) {
      setError(errorMessage(e, 'Could not publish listing.'));
    }
  }

  return (
    <Screen keyboard>
      <AppText variant="muted">Farmer listing prices are set by you and shown separately from official market observations.</AppText>
      {!!error && <InlineMessage text={error} tone="error" onDismiss={() => setError('')} />}
      <TextField label="Listing title" placeholder="e.g. Fresh red onions" value={form.title} onChangeText={update('title')} />
      <TextField label="Crop type" placeholder="e.g. Onion" value={form.cropType} onChangeText={update('cropType')} />
      <TextField label="Description" placeholder="Quality, harvest date, packing" multiline value={form.description} onChangeText={update('description')} />
      <TextField label="Price per kg (LKR)" keyboardType="decimal-pad" value={form.price} onChangeText={update('price')} />
      <TextField label="Available quantity (kg)" keyboardType="decimal-pad" value={form.quantity} onChangeText={update('quantity')} />
      <TextField label="District or collection area" value={form.address} onChangeText={update('address')} />
      <LocationPicker value={location} onChange={setLocation} />
      <Button label={loading ? 'Publishing…' : 'Publish listing'} loading={loading} onPress={() => void publish()} style={{ marginTop: 20 }} />
    </Screen>
  );
}
