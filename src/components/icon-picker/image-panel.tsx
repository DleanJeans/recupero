import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import {
  DEFAULT_CROP,
  type ImageClear,
  type ImageCrop,
  imageIcon,
  isImageUrl,
  isLocalImageUri,
  parseIcon,
} from '../../utils/icon-utils';
import { getImageSearchUrl } from '../../utils/image-search-utils';
import { savePhoto } from '../../utils/photos';
import { Button } from '../button';
import { Text, TextInput } from '../text';
import { ImageCropEditor } from './image-crop-editor';
import { ImageSearchModal } from './image-search-modal';

interface Props {
  value: string;
  /** Starting search for Google Images, usually the item's name. */
  nameHint?: string;
  /** False: don't open Google Images by itself on an empty tab. */
  autoSearch?: boolean;
  onUse: (value: string) => void;
}

/** Wait for typing to pause before previewing, so half-typed links aren't fetched. */
const PREVIEW_DELAY_MS = 600;

/** Let the picker's slide-in animation finish before opening Google Images on top of it. */
const OPEN_SEARCH_DELAY_MS = 600;

/** Reads the clipboard text. Resolves to '' when it is empty or this build lacks the clipboard module. */
async function readClipboardText(): Promise<string> {
  try {
    const Clipboard: typeof import('expo-clipboard') = require('expo-clipboard');
    return (await Clipboard.getStringAsync()).trim();
  } catch {
    return '';
  }
}

/** An image as the icon: a photo from the phone, Google Images or a pasted link, then crop. Kept on the phone. */
export function ImagePanel({ value, nameHint, autoSearch = true, onUse }: Props) {
  const [initial] = useState(() => {
    const parsed = parseIcon(value);
    return parsed.kind === 'image' ? { url: parsed.uri, crop: parsed.crop ?? DEFAULT_CROP, clear: parsed.clear } : null;
  });
  const [url, setUrl] = useState(initial?.url ?? '');
  const [crop, setCrop] = useState<ImageCrop>(initial?.crop ?? DEFAULT_CROP);
  const [clear, setClear] = useState<ImageClear | undefined>(initial?.clear);
  const [preview, setPreview] = useState(url);
  const [searching, setSearching] = useState(false);

  const urlRef = useRef(url);
  urlRef.current = url;
  const openWebSearch = () => window.open(getImageSearchUrl(nameHint ?? ''), '_blank', 'noopener');

  // Opening the tab with no picture yet: use a copied image link, otherwise start Google Images.
  useEffect(() => {
    if (initial) return;
    // Web has no WebView: the Search Google Images button opens a browser tab instead.
    if (Platform.OS === 'web') return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    readClipboardText().then(text => {
      if (cancelled) return;
      if (isImageUrl(text)) {
        setUrl(text);
        setPreview(text);
      } else if (autoSearch) {
        // A Modal opened while the picker is still sliding in comes up as a blank gray screen.
        timer = setTimeout(() => setSearching(true), OPEN_SEARCH_DELAY_MS);
      }
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [initial, autoSearch]);

  // Web: coming back from the Google Images tab, use the image link copied there.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const useCopiedLink = () => {
      readClipboardText().then(text => {
        if (isImageUrl(text) && text !== urlRef.current.trim()) {
          setUrl(text);
          setPreview(text);
          setCrop(DEFAULT_CROP);
          setClear(undefined);
        }
      });
    };
    window.addEventListener('focus', useCopiedLink);
    return () => window.removeEventListener('focus', useCopiedLink);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setPreview(url.trim()), PREVIEW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [url]);

  const changeUrl = (next: string) => {
    setUrl(next);
    if (next.trim() !== initial?.url) {
      setCrop(DEFAULT_CROP);
      setClear(undefined);
    }
  };

  const choosePhoto = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true });
      const asset = picked.assets?.[0];
      if (!asset) return;
      const saved = await savePhoto(asset.uri, asset.name);
      setUrl(saved);
      setPreview(saved);
      setCrop(DEFAULT_CROP);
      setClear(undefined);
    } catch {
      Alert.alert('Could not open the photo', 'Try another one.');
    }
  };

  const valid = isImageUrl(url) || isLocalImageUri(url);

  return (
    <View style={styles.panel}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {Platform.OS === 'android' ? (
          <Pressable
            style={({ pressed }) => [styles.searchButton, pressed && styles.pressed]}
            onPress={choosePhoto}
            accessibilityRole="button"
          >
            <Ionicons
              name="image-outline"
              size={18}
              color={Colors.text.primary}
            />
            <Text style={styles.searchLabel}>Choose photo</Text>
          </Pressable>
        ) : null}
        <Pressable
          style={({ pressed }) => [styles.searchButton, pressed && styles.pressed]}
          onPress={() => (Platform.OS === 'web' ? openWebSearch() : setSearching(true))}
          accessibilityRole="button"
        >
          <Ionicons
            name="search"
            size={18}
            color={Colors.text.primary}
          />
          <Text style={styles.searchLabel}>Search Google Images</Text>
        </Pressable>

        <Text style={styles.label}>Paste an image link</Text>
        <TextInput
          style={styles.input}
          // A photo's file path means nothing to read
          value={isLocalImageUri(url) ? '' : url}
          onChangeText={changeUrl}
          placeholder="https://…/picture.png"
          placeholderTextColor={Colors.text.faint}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="done"
          onSubmitEditing={() => setPreview(url.trim())}
        />
        {url.trim() !== '' && !valid && <Text style={styles.error}>Links start with https://</Text>}

        {(isImageUrl(preview) || isLocalImageUri(preview)) && preview === url.trim() ? (
          <ImageCropEditor
            url={preview}
            crop={crop}
            onChange={setCrop}
            clear={clear}
            onClearChange={setClear}
          />
        ) : (
          <Text style={styles.note}>
            Pictures are saved on this device after they load once, so they show offline too.
          </Text>
        )}
      </ScrollView>
      <Button
        variant="primary"
        disabled={!valid}
        onPress={() => onUse(imageIcon(url, crop, clear))}
      >
        Use image
      </Button>
      {searching && (
        <ImageSearchModal
          initialQuery={nameHint ?? ''}
          onClose={() => setSearching(false)}
          onPick={picked => {
            setSearching(false);
            changeUrl(picked);
            setPreview(picked);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, gap: 8 },
  flex: { flex: 1 },
  content: { gap: 8, paddingBottom: 8 },
  searchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    paddingVertical: 12,
  },
  searchLabel: { color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  label: { color: Colors.text.muted, fontSize: 12, marginTop: 4 },
  input: {
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  error: { color: Colors.type.undesirable, fontSize: 12 },
  note: { color: Colors.text.muted, fontSize: 12, lineHeight: 17 },
  pressed: { opacity: 0.6 },
});
