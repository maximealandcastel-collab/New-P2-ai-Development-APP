// Bluetooth SIG Heart Rate Measurement (0x2A37), little endian.
int? decodeHeartRate(List<int> packet) {
  if (packet.length < 2) return null;
  final flags = packet.first;
  if ((flags & 6) == 4) return null; // Contact supported but absent.
  final wide = (flags & 1) != 0;
  if (wide && packet.length < 3) return null;
  final bpm = packet[1] + (wide ? packet[2] << 8 : 0);
  return bpm > 0 ? bpm : null;
}
