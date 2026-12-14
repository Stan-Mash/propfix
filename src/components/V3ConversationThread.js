import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { formatMessageTime, messagesFor } from '../utils/v3Labels';

export default function V3ConversationThread({ ws, targetType, targetId, propertyName, unitCode }) {
  const [draft, setDraft] = useState('');
  const thread = messagesFor(ws.messages, targetType, targetId);

  const send = () => {
    if (!draft.trim()) return;
    ws.addMessage({ targetType, targetId, propertyName, unitCode, text: draft });
    setDraft('');
  };

  return (
    <View style={st.wrap}>
      <Text style={st.label}>CONVERSATION THREAD ({thread.length})</Text>
      {thread.length === 0 ? (
        <Text style={st.empty}>No messages yet. Questions sent with Ask appear here.</Text>
      ) : (
        thread.map((m) => {
          const mine = m.sender === ws.actorName;
          return (
            <View key={m.id} style={[st.bubble, mine ? st.mine : st.theirs]}>
              <View style={st.head}>
                <Text style={st.sender}>{m.sender}</Text>
                <Text style={st.time}>{formatMessageTime(m.timestamp)}</Text>
              </View>
              <Text style={st.text}>{m.text}</Text>
            </View>
          );
        })
      )}
      <View style={st.composer}>
        <TextInput
          style={st.input}
          value={draft}
          onChangeText={setDraft}
          placeholder="Write a follow-up..."
          placeholderTextColor="#94A3B8"
          multiline
        />
        <TouchableOpacity style={st.sendBtn} onPress={send} activeOpacity={0.8}>
          <MaterialIcons name="send" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { gap: 8, marginTop: 12 },
  label: { fontSize: 11, fontWeight: '800', color: '#475569', letterSpacing: 0.6 },
  empty: { fontSize: 12.5, color: '#64748B' },
  bubble: { borderRadius: 12, padding: 10, gap: 3, maxWidth: '92%' },
  mine: { alignSelf: 'flex-end', backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#BBF7D0' },
  theirs: { alignSelf: 'flex-start', backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' },
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  sender: { fontSize: 11.5, fontWeight: '800', color: '#0D6E4F' },
  time: { fontSize: 10.5, color: '#94A3B8', fontVariant: ['tabular-nums'] },
  text: { fontSize: 13.5, color: '#0F172A' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { flex: 1, minHeight: 44, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13.5, color: '#0F172A', backgroundColor: '#FFFFFF' },
  sendBtn: { width: 44, height: 44, borderRadius: 10, backgroundColor: '#0D6E4F', alignItems: 'center', justifyContent: 'center' },
});
