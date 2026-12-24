import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_gate.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_models.dart';
import 'package:pler_to_pler_app/features/profile/data/models/user_model.dart';
import 'package:pler_to_pler_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:url_launcher/url_launcher.dart';

/// Shared visual language for the marketplace, derived from the active tenant
/// theme (falls back to the P2P brand). Warm canvas, brand-orange pills.
class MP {
  static Color get brand => TenantBrandService.to.primaryColor;
  static Color get brandSoft => brand.withOpacity(.10);
  static const ink = Color(0xFF181A20);
  static const muted = Color(0xFF6E717C);
  static const line = Color(0xFFE7E3DE);
  static const canvas = Color(0xFFFBF8F5);
  static const card = Color(0xFFFFFEFC);
  static const ok = Color(0xFF1F9D57);
  static const warn = Color(0xFFB4561B);

  static BoxDecoration cardBox({Color? border}) => BoxDecoration(
        color: card,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: border ?? line),
        boxShadow: const [BoxShadow(color: Color(0x0D3A2A1A), blurRadius: 14, offset: Offset(0, 4))],
      );
}

String fmtDate(DateTime utc) {
  final d = utc.toLocal();
  const w = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return '${w[d.weekday - 1]}, ${m[d.month - 1]} ${d.day}, ${d.year}';
}

String fmtTime(DateTime utc) {
  final d = utc.toLocal();
  final h = d.hour % 12 == 0 ? 12 : d.hour % 12;
  return '$h:${d.minute.toString().padLeft(2, '0')} ${d.hour < 12 ? 'AM' : 'PM'}';
}

String fmtRange(DateTime a, DateTime b) => '${fmtTime(a)} - ${fmtTime(b)}';

/// App-entitlement gate for this new booking service (not the legacy
/// human-trainer subscription). Unknown profile state defers to the server,
/// which re-validates entitlement on quote/booking.
bool passesBookingGate() {
  UserModel? user;
  var loaded = false;
  try {
    user = ProfileController.to.userData;
    loaded = user != null;
  } catch (_) {}
  return appEntitlementDecision(
        profileLoaded: loaded,
        subscriptionTier: user?.subscriptionTier,
        subscriptionEndDate: user?.subscriptionEndDate,
      ) !=
      GateDecision.paywall;
}

void openBookingPaywall(String trainerId) {
  Get.toNamed(AppRoute.paywallScreen, arguments: {
    'nextRoute': AppRoute.marketplaceTrainerScreen,
    'nextArguments': trainerId,
  });
}

class TenantLogo extends StatelessWidget {
  const TenantLogo({super.key, this.height = 34});
  final double height;
  @override
  Widget build(BuildContext context) {
    final path = TenantBrandService.to.logoAssetPath;
    if (path == null || path.isEmpty) return const SizedBox.shrink();
    Widget unavailable(BuildContext context, Object error, StackTrace? trace) =>
        const SizedBox.shrink();
    final img = path.startsWith('http')
        ? Image.network(path, height: height, errorBuilder: unavailable)
        : Image.asset(path, height: height, errorBuilder: unavailable);
    return Semantics(label: TenantBrandService.to.displayName, child: img);
  }
}

class MPHeader extends StatelessWidget {
  const MPHeader({super.key, this.actions = const []});
  final List<Widget> actions;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(12, 6, 12, 4),
        child: Row(children: [
          RoundIcon(icon: Icons.arrow_back_ios_new_rounded, label: 'Back', onTap: () => Get.back()),
          const Expanded(child: Center(child: TenantLogo())),
          if (actions.isEmpty) const SizedBox(width: 40) else ...actions,
        ]),
      );
}

class RoundIcon extends StatelessWidget {
  const RoundIcon({super.key, required this.icon, required this.label, required this.onTap, this.badge = false});
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final bool badge;
  @override
  Widget build(BuildContext context) => Tooltip(
        message: label,
        child: InkResponse(
          onTap: onTap,
          radius: 24,
          child: Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(color: MP.card, shape: BoxShape.circle, border: Border.all(color: MP.line)),
            child: Icon(icon, size: 18, color: MP.ink),
          ),
        ),
      );
}

class PillButton extends StatelessWidget {
  const PillButton({super.key, required this.label, this.icon, this.onTap, this.outlined = false, this.busy = false});
  final String label;
  final IconData? icon;
  final VoidCallback? onTap;
  final bool outlined, busy;
  @override
  Widget build(BuildContext context) {
    final enabled = onTap != null && !busy;
    final fg = outlined ? MP.brand : Colors.white;
    return Opacity(
      opacity: enabled ? 1 : .45,
      child: Material(
        color: MP.card,
        shape: StadiumBorder(side: outlined ? BorderSide(color: MP.brand, width: 1.4) : BorderSide.none),
        child: Ink(
          decoration: outlined ? null : P2PAccentPill.decoration(radius: 999),
          child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: enabled ? onTap : null,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
            child: Row(mainAxisSize: MainAxisSize.min, mainAxisAlignment: MainAxisAlignment.center, children: [
              if (busy)
                SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: fg))
              else if (icon != null)
                Icon(icon, size: 18, color: fg),
              if (busy || icon != null) const SizedBox(width: 8),
              Flexible(
                child: Text(label,
                    textAlign: TextAlign.center,
                    style: TextStyle(color: fg, fontWeight: FontWeight.w700, fontSize: 15)),
              ),
            ]),
          ),
        ),
        ),
      ),
    );
  }
}

class ChoiceTile extends StatelessWidget {
  const ChoiceTile({super.key, required this.icon, required this.title, required this.subtitle, required this.selected, this.onTap});
  final IconData icon;
  final String title, subtitle;
  final bool selected;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) => Semantics(
        selected: selected,
        button: true,
        child: Opacity(
          opacity: onTap == null ? .45 : 1,
          child: InkWell(
            borderRadius: BorderRadius.circular(14),
            onTap: onTap,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 180),
              padding: const EdgeInsets.all(10),
              decoration: selected ? P2PAccentPill.decoration(radius: 14) : BoxDecoration(
                color: MP.card,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: selected ? MP.brand : MP.line, width: selected ? 1.6 : 1),
              ),
              child: Column(children: [
                Icon(icon, color: selected ? Colors.white : MP.ink, size: 22),
                const SizedBox(height: 4),
                Text(title, textAlign: TextAlign.center, style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5, color: selected ? Colors.white : MP.ink)),
                const SizedBox(height: 2),
                Text(subtitle, textAlign: TextAlign.center, style: TextStyle(fontSize: 10.5, color: selected ? Colors.white : MP.muted)),
              ]),
            ),
          ),
        ),
      );
}

/// Honest "not configured" notice. Used wherever the reference designs show
/// payment, GPS, video, reviews or earnings that are not wired yet.
class BlockerNote extends StatelessWidget {
  const BlockerNote({super.key, required this.title, required this.body, this.icon = Icons.lock_outline_rounded});
  final String title, body;
  final IconData icon;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: const Color(0xFFFFF4EA),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFF3D4B8)),
        ),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(icon, size: 18, color: MP.warn),
          const SizedBox(width: 10),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: const TextStyle(fontWeight: FontWeight.w700, color: MP.ink, fontSize: 13)),
              const SizedBox(height: 2),
              Text(body, style: const TextStyle(color: MP.muted, fontSize: 12, height: 1.35)),
            ]),
          ),
        ]),
      );
}

class ErrorRetry extends StatelessWidget {
  const ErrorRetry({super.key, required this.message, required this.onRetry});
  final String message;
  final VoidCallback onRetry;
  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(28),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Icon(Icons.cloud_off_rounded, size: 40, color: MP.brand),
            const SizedBox(height: 10),
            Text(message, textAlign: TextAlign.center, style: const TextStyle(color: MP.ink, fontSize: 14)),
            const SizedBox(height: 14),
            PillButton(label: 'Try again', icon: Icons.refresh_rounded, onTap: onRetry),
          ]),
        ),
      );
}

class SkeletonList extends StatelessWidget {
  const SkeletonList({super.key, this.count = 4});
  final int count;
  @override
  Widget build(BuildContext context) => ListView.separated(
        padding: const EdgeInsets.all(16),
        physics: const NeverScrollableScrollPhysics(),
        shrinkWrap: true,
        itemCount: count,
        separatorBuilder: (_, __) => const SizedBox(height: 12),
        itemBuilder: (_, __) => Container(
          height: 96,
          decoration: BoxDecoration(color: const Color(0xFFF1ECE6), borderRadius: BorderRadius.circular(16)),
        ),
      );
}

class TrainerAvatar extends StatelessWidget {
  const TrainerAvatar({super.key, required this.name, required this.url, this.size = 64, this.radius = 14});
  final String name, url;
  final double size, radius;
  @override
  Widget build(BuildContext context) {
    final initials = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty).take(2).map((p) => p[0].toUpperCase()).join();
    final fallback = Container(
      width: size,
      height: size,
      color: MP.brandSoft,
      alignment: Alignment.center,
      child: Text(initials.isEmpty ? 'T' : initials,
          style: TextStyle(color: MP.brand, fontWeight: FontWeight.w800, fontSize: size * .3)),
    );
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: url.startsWith('http')
          ? Image.network(url, width: size, height: size, fit: BoxFit.cover, errorBuilder: (_, __, ___) => fallback)
          : fallback,
    );
  }
}

class StatusChip extends StatelessWidget {
  const StatusChip(this.status, {super.key});
  final String status;
  @override
  Widget build(BuildContext context) {
    final c = switch (status) {
      'confirmed' || 'completed' => MP.ok,
      'cancelled' || 'rejected' => const Color(0xFFB3261E),
      _ => MP.brand,
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: c.withOpacity(.1), borderRadius: BorderRadius.circular(20)),
      child: Text(statusLabel(status), style: TextStyle(color: c, fontWeight: FontWeight.w700, fontSize: 11.5)),
    );
  }
}

void showMpError(Object e) {
  Get.snackbar('Something went wrong', e.toString(),
      snackPosition: SnackPosition.BOTTOM, margin: const EdgeInsets.all(12), backgroundColor: MP.card);
}

Future<void> openCalendar(MarketplaceBooking b) async {
  String f(DateTime d) => d.toUtc().toIso8601String().replaceAll(RegExp(r'[-:]'), '').split('.').first + 'Z';
  final uri = Uri.https('calendar.google.com', '/calendar/render', {
    'action': 'TEMPLATE',
    'text': 'Training with ${b.trainerName}',
    'dates': '${f(b.startsAt)}/${f(b.endsAt)}',
    'details': '${modeLabel(b.mode)} session. Booking ${b.id}. Status: ${statusLabel(b.status)}.',
    'location': [b.venueName, b.venueAddress].where((s) => s.isNotEmpty).join(', '),
  });
  if (!await launchUrl(uri, mode: LaunchMode.externalApplication)) {
    showMpError('Could not open a calendar app.');
  }
}

Future<void> openDirections(String address) async {
  final uri = Uri.https('www.openstreetmap.org', '/search', {'query': address});
  if (!await launchUrl(uri, mode: LaunchMode.externalApplication)) {
    showMpError('Could not open maps.');
  }
}

/// Builds the Leaflet document. Only published business venue coordinates are
/// plotted; trainers without coordinates are not placed anywhere.
String buildLeafletHtml(List<MarketplaceTrainer> trainers, {double? userLat, double? userLng, required String brandHex, List<Map<String, dynamic>>? locationPins}) {
  final pins = locationPins ?? trainers
      .where((t) => t.offering?.publicPin == true)
      .map((t) => {
            'id': t.id,
            'name': t.name,
            'venue': t.offering!.venueName,
            'lat': t.offering!.latitude,
            'lng': t.offering!.longitude,
            'price': t.fromPriceCents == null ? '' : formatCents(t.fromPriceCents!),
          })
      .toList();
  const token = String.fromEnvironment('MAPBOX_ACCESS_TOKEN');
  final useMapbox = RegExp(r'^pk\.[A-Za-z0-9._-]+$').hasMatch(token);
  final tiles = useMapbox
      ? 'https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/256/{z}/{x}/{y}?access_token=${Uri.encodeQueryComponent(token)}'
      : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
  const osm = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
  final attribution = useMapbox
      ? '&copy; <a href="https://www.mapbox.com/about/maps/">Mapbox</a> $osm · <a href="https://www.mapbox.com/contribute/">Improve this map</a>'
      : '$osm contributors';
  final data = jsonEncode({
    'pins': pins,
    'user': userLat == null || userLng == null ? null : [userLat, userLng],
    'tiles': tiles,
    'attribution': attribution,
    'mapbox': useMapbox,
    'pinType': locationPins == null ? 'trainers' : 'gyms',
  })
      .replaceAll('<', r'\u003c');
  return '''<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https://api.mapbox.com https://*.tile.openstreetmap.org https://unpkg.com data:; style-src https://api.mapbox.com https://unpkg.com 'unsafe-inline'; script-src https://unpkg.com 'unsafe-inline';">
${useMapbox ? '<link rel="stylesheet" href="https://api.mapbox.com/mapbox-gl-js/v3.9.4/mapbox-gl.css">' : ''}
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
<style>html,body,#m{height:100%;margin:0;background:#F3EFEA;font-family:-apple-system,sans-serif}
.p{background:#fff;border:1.5px solid $brandHex;border-radius:12px;padding:4px 8px;font-size:12px;font-weight:700;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.15)}
.p span{color:$brandHex;margin-left:4px}#maperror{position:absolute;left:12px;right:12px;top:12px;z-index:1000;padding:10px;background:white;border-radius:10px;font-size:12px;display:none;pointer-events:none}</style></head><body><div id="maperror" role="status"></div><div id="m"></div><script>
if(!window.L){document.getElementById('m').textContent='The map could not load. Check your connection or switch to List.';}else{
var D=$data;var map=L.map('m',{zoomControl:false});
L.tileLayer(D.tiles,{maxZoom:19,attribution:D.attribution}).on('tileerror',function(){var e=document.getElementById('maperror');e.textContent='Some map tiles could not load. You can still browse the results below.';e.style.display='block';}).addTo(map);
if(D.mapbox){
  var logo=L.control({position:'bottomleft'});
  logo.onAdd=function(){
    var link=L.DomUtil.create('a','mapboxgl-ctrl-logo');
    link.href='https://www.mapbox.com/about/maps/';
    link.setAttribute('aria-label','Mapbox');
    return link;
  };
  logo.addTo(map);
}
var pts=[];function esc(s){var d=document.createElement('div');d.textContent=s;return d.innerHTML;}
var markers=L.layerGroup().addTo(map), timer, version=0;
function paint(pins) {
  markers.clearLayers();
  var groups={};
  pins.forEach(function(p){
    var key=p.lat+','+p.lng;
    (groups[key]||(groups[key]=[])).push(p);
  });
  Object.keys(groups).forEach(function(key){
    var group=groups[key], p=group[0];
    var label=group.length>1?group.length+' '+D.pinType:esc(p.name)+(p.price?'<span>from '+esc(p.price)+'</span>':'');
    var ic=L.divIcon({className:'',html:'<div class="p">'+label+'</div>',iconAnchor:[20,14]});
    var marker=L.marker([p.lat,p.lng],{icon:ic,title:p.venue}).addTo(markers);
    function select(t){window.flutter_inappwebview.callHandler('pin',t.id);}
    if(group.length===1){marker.on('click',function(){select(p);});return;}
    var box=document.createElement('div');box.style.cssText='max-height:140px;overflow:auto';
    group.forEach(function(t){
      var button=document.createElement('button');button.textContent=t.name+' →';
      button.style.cssText='display:block;background:white;border:none;min-height:44px;font-weight:bold';
      button.onclick=function(){select(t);map.closePopup();};box.appendChild(button);
    });
    marker.bindPopup(box);
  });
}
D.pins.forEach(function(p){pts.push([p.lat,p.lng]);});
paint(D.pins);
if(D.user){
  L.circleMarker(D.user,{radius:7,color:'#fff',weight:2,fillColor:'#2879ef',fillOpacity:1}).addTo(map).bindTooltip('Search center');
  map.setView(D.user,12);
}else if(pts.length){map.fitBounds(pts,{padding:[40,40],maxZoom:14});}else{map.setView([39.5,-98.35],4);}
function refresh(){
  clearTimeout(timer);
  var request=++version;
  timer=setTimeout(async function(){
    var b=map.getBounds(),world=b.getEast()-b.getWest()>=360;
    var wrap=function(n){return ((n+180)%360+360)%360-180;};
    try {
      var result=await window.flutter_inappwebview.callHandler('viewport',
        world?-180:wrap(b.getWest()),Math.max(-90,b.getSouth()),world?180:wrap(b.getEast()),Math.min(90,b.getNorth()));
      if(request===version && Array.isArray(result))paint(result);
    } catch(e){ /* Preserve the last successful view while offline. */ }
  },300);
}
map.on('moveend',refresh);
window.addEventListener('flutterInAppWebViewPlatformReady',refresh);
if(window.flutter_inappwebview && window.flutter_inappwebview.callHandler)refresh();
}
</script></body></html>''';
}

class VenueMap extends StatelessWidget {
  const VenueMap({super.key, required this.trainers, this.userLat, this.userLng, required this.onPin, this.loadPins, this.locationPins});
  final List<MarketplaceTrainer> trainers;
  final double? userLat, userLng;
  final void Function(String trainerId) onPin;
  final Future<List<Map<String,dynamic>>?> Function(List<double>)? loadPins;
  final List<Map<String, dynamic>>? locationPins;

  @override
  Widget build(BuildContext context) {
    final hex = '#${MP.brand.value.toRadixString(16).padLeft(8, '0').substring(2)}';
    final html = buildLeafletHtml(trainers, userLat: userLat, userLng: userLng, brandHex: hex, locationPins: locationPins);
    return InAppWebView(

      initialData: InAppWebViewInitialData(data: html, baseUrl: WebUri('https://localhost/')),
      initialSettings: InAppWebViewSettings(
        javaScriptEnabled: true,
        allowFileAccess: false,
        allowContentAccess: false,
        javaScriptCanOpenWindowsAutomatically: false,
        supportMultipleWindows: false,
        mediaPlaybackRequiresUserGesture: true,
        transparentBackground: true,
        useShouldOverrideUrlLoading: true,
      ),
      onWebViewCreated: (c) {
        var allowed = locationPins?.map((pin) => pin['id']).whereType<String>().toSet() ??
            trainers.where((t) => t.offering?.publicPin == true).map((t) => t.id).toSet();
        var request = 0;
        c.addJavaScriptHandler(handlerName: 'viewport', callback: (args) async {
          if (args.length != 4 || args.any((n) => n is! num || !n.isFinite)) return null;
          final current = ++request;
          final result = await loadPins?.call(args.cast<num>().map((n) => n.toDouble()).toList());
          if (current != request || result == null) return null;
          allowed = result.map((p) => p['id'] as String).toSet();
          return result;
        });
        c.addJavaScriptHandler(handlerName: 'pin', callback: (args) {
          final id = args.isEmpty ? null : args.first;
          if (id is String && allowed.contains(id)) onPin(id);
          return null;
        });
      },
      shouldOverrideUrlLoading: (c, action) async {
        final url = action.request.url;
        if (url == null || url.host == 'localhost' || url.scheme == 'about' || url.scheme == 'data') {
          return NavigationActionPolicy.ALLOW;
        }
        // Attribution links open outside; nothing else may navigate the map.
        if (url.scheme == 'https' && (url.host == 'openstreetmap.org' || url.host == 'www.openstreetmap.org' || url.host == 'www.mapbox.com')) {
          await launchUrl(url, mode: LaunchMode.externalApplication);
        }
        return NavigationActionPolicy.CANCEL;
      },
    );
  }
}
