package com.champions.carrace;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.nearby.Nearby;
import com.google.android.gms.nearby.connection.AdvertisingOptions;
import com.google.android.gms.nearby.connection.ConnectionInfo;
import com.google.android.gms.nearby.connection.ConnectionLifecycleCallback;
import com.google.android.gms.nearby.connection.ConnectionResolution;
import com.google.android.gms.nearby.connection.ConnectionsClient;
import com.google.android.gms.nearby.connection.ConnectionsStatusCodes;
import com.google.android.gms.nearby.connection.DiscoveredEndpointInfo;
import com.google.android.gms.nearby.connection.DiscoveryOptions;
import com.google.android.gms.nearby.connection.EndpointDiscoveryCallback;
import com.google.android.gms.nearby.connection.Payload;
import com.google.android.gms.nearby.connection.PayloadCallback;
import com.google.android.gms.nearby.connection.PayloadTransferUpdate;
import com.google.android.gms.nearby.connection.Strategy;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@CapacitorPlugin(
    name = "NearbyConnections",
    permissions = {
        @Permission(strings = { Manifest.permission.CAMERA }, alias = "camera"),
        @Permission(
            strings = {
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.BLUETOOTH_SCAN,
                Manifest.permission.BLUETOOTH_ADVERTISE,
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.NEARBY_WIFI_DEVICES
            },
            alias = "nearby"
        )
    }
)
public class NearbyConnectionsPlugin extends Plugin {
    private static final String SERVICE_ID = "com.champions.carrace.P2P";
    private static final int MAX_GUEST_CONNECTIONS = 11; // 1 Host + 11 Guests = 12 Players Max

    private ConnectionsClient connectionsClient;
    private final Map<String, String> connectedEndpoints = new ConcurrentHashMap<>();
    private final Map<String, String> pendingEndpointNames = new ConcurrentHashMap<>();
    private volatile String targetRoomToken = null;
    private volatile boolean isHostRole = false;
    private volatile boolean roomLocked = false;
    private volatile int maxGuests = MAX_GUEST_CONNECTIONS;

    @Override
    public void load() {
        connectionsClient = Nearby.getConnectionsClient(getContext());
    }

    private String[] getRequiredNearbyPermissions() {
        List<String> perms = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            perms.add(Manifest.permission.NEARBY_WIFI_DEVICES);
            perms.add(Manifest.permission.BLUETOOTH_SCAN);
            perms.add(Manifest.permission.BLUETOOTH_ADVERTISE);
            perms.add(Manifest.permission.BLUETOOTH_CONNECT);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            perms.add(Manifest.permission.BLUETOOTH_SCAN);
            perms.add(Manifest.permission.BLUETOOTH_ADVERTISE);
            perms.add(Manifest.permission.BLUETOOTH_CONNECT);
            perms.add(Manifest.permission.ACCESS_FINE_LOCATION);
        } else {
            perms.add(Manifest.permission.ACCESS_FINE_LOCATION);
        }
        return perms.toArray(new String[0]);
    }

    private boolean hasNearbyPermissions() {
        for (String perm : getRequiredNearbyPermissions()) {
            if (ContextCompat.checkSelfPermission(getContext(), perm) != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
        }
        return true;
    }

    private JSArray buildEndpointIdArray() {
        JSArray arr = new JSArray();
        for (String id : connectedEndpoints.keySet()) {
            arr.put(id);
        }
        return arr;
    }

    @PluginMethod
    public void checkPermissionsState(PluginCall call) {
        JSObject ret = new JSObject();
        boolean cameraGranted = ContextCompat.checkSelfPermission(
            getContext(),
            Manifest.permission.CAMERA
        ) == PackageManager.PERMISSION_GRANTED;
        ret.put("camera", cameraGranted ? "granted" : "prompt");
        ret.put("nearby", hasNearbyPermissions() ? "granted" : "prompt");
        call.resolve(ret);
    }

    @PluginMethod
    public void requestNearbyPermissions(PluginCall call) {
        if (hasNearbyPermissions()) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("nearby", call, "nearbyPermissionCallback");
    }

    @PermissionCallback
    private void nearbyPermissionCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", hasNearbyPermissions());
        call.resolve(ret);
    }

    @PluginMethod
    public void requestCameraAccess(PluginCall call) {
        if (getPermissionState("camera") == PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("camera", call, "cameraPermissionCallback");
    }

    @PermissionCallback
    private void cameraPermissionCallback(PluginCall call) {
        JSObject ret = new JSObject();
        boolean granted = getPermissionState("camera") == PermissionState.GRANTED;
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
        Uri uri = Uri.fromParts("package", getContext().getPackageName(), null);
        intent.setData(uri);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void startAdvertising(PluginCall call) {
        String roomCode = call.getString("roomCode", "");
        String playerName = call.getString("playerName", "Host");
        int requestedMax = call.getInt("maxGuests", MAX_GUEST_CONNECTIONS);
        if (!hasNearbyPermissions()) {
            call.reject("NEARBY_PERMISSIONS_MISSING");
            return;
        }

        isHostRole = true;
        roomLocked = false;
        maxGuests = Math.max(1, Math.min(MAX_GUEST_CONNECTIONS, requestedMax));
        targetRoomToken = roomCode;
        connectionsClient.stopAdvertising();
        connectionsClient.stopDiscovery();

        String endpointName = roomCode + "|" + playerName;
        AdvertisingOptions options = new AdvertisingOptions.Builder()
            .setStrategy(Strategy.P2P_STAR)
            .build();

        connectionsClient
            .startAdvertising(endpointName, SERVICE_ID, connectionLifecycleCallback, options)
            .addOnSuccessListener(unused -> {
                JSObject ret = new JSObject();
                ret.put("advertising", true);
                call.resolve(ret);
            })
            .addOnFailureListener(e -> call.reject("ADVERTISE_FAILED: " + e.getMessage()));
    }

    @PluginMethod
    public void startDiscovery(PluginCall call) {
        String roomCode = call.getString("roomCode", "");
        String playerName = call.getString("playerName", "Guest");
        if (!hasNearbyPermissions()) {
            call.reject("NEARBY_PERMISSIONS_MISSING");
            return;
        }

        isHostRole = false;
        roomLocked = false;
        targetRoomToken = roomCode;
        connectionsClient.stopDiscovery();
        connectionsClient.stopAdvertising();
        connectionsClient.stopAllEndpoints();
        connectedEndpoints.clear();
        pendingEndpointNames.clear();

        DiscoveryOptions options = new DiscoveryOptions.Builder()
            .setStrategy(Strategy.P2P_STAR)
            .build();

        connectionsClient
            .startDiscovery(SERVICE_ID, new EndpointDiscoveryCallback() {
                @Override
                public void onEndpointFound(@NonNull String endpointId, @NonNull DiscoveredEndpointInfo info) {
                    String name = info.getEndpointName();
                    if (targetRoomToken != null && !targetRoomToken.isEmpty() && name.startsWith(targetRoomToken + "|")) {
                        connectionsClient.stopDiscovery();
                        connectionsClient.requestConnection(
                            playerName,
                            endpointId,
                            connectionLifecycleCallback
                        );
                    }
                }

                @Override
                public void onEndpointLost(@NonNull String endpointId) {
                    // Handled if connection fails
                }
            }, options)
            .addOnSuccessListener(unused -> {
                JSObject ret = new JSObject();
                ret.put("discovering", true);
                call.resolve(ret);
            })
            .addOnFailureListener(e -> call.reject("DISCOVERY_FAILED: " + e.getMessage()));
    }

    @PluginMethod
    public void setRoomLocked(PluginCall call) {
        boolean locked = call.getBoolean("locked", true);
        roomLocked = locked;
        if (locked && isHostRole) {
            connectionsClient.stopAdvertising();
        }
        call.resolve();
    }

    @PluginMethod
    public void kickEndpoint(PluginCall call) {
        String endpointId = call.getString("endpointId", "");
        if (!endpointId.isEmpty()) {
            connectionsClient.disconnectFromEndpoint(endpointId);
            connectedEndpoints.remove(endpointId);
            pendingEndpointNames.remove(endpointId);
        }
        call.resolve();
    }

    @PluginMethod
    public void sendMessage(PluginCall call) {
        String payloadJson = call.getString("payload", "");
        String targetEndpointId = call.getString("targetEndpointId", "");

        if (connectedEndpoints.isEmpty()) {
            call.reject("NOT_CONNECTED");
            return;
        }

        Payload payload = Payload.fromBytes(payloadJson.getBytes(StandardCharsets.UTF_8));
        if (!targetEndpointId.isEmpty()) {
            if (!connectedEndpoints.containsKey(targetEndpointId)) {
                call.reject("ENDPOINT_NOT_CONNECTED");
                return;
            }
            connectionsClient
                .sendPayload(targetEndpointId, payload)
                .addOnSuccessListener(unused -> call.resolve())
                .addOnFailureListener(e -> call.reject("SEND_FAILED: " + e.getMessage()));
            return;
        }

        List<String> targets = new ArrayList<>(connectedEndpoints.keySet());
        connectionsClient
            .sendPayload(targets, payload)
            .addOnSuccessListener(unused -> call.resolve())
            .addOnFailureListener(e -> call.reject("SEND_FAILED: " + e.getMessage()));
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        connectionsClient.stopAdvertising();
        connectionsClient.stopDiscovery();
        connectionsClient.stopAllEndpoints();
        connectedEndpoints.clear();
        pendingEndpointNames.clear();
        targetRoomToken = null;
        roomLocked = false;
        isHostRole = false;
        call.resolve();
    }

    private final ConnectionLifecycleCallback connectionLifecycleCallback = new ConnectionLifecycleCallback() {
        @Override
        public void onConnectionInitiated(@NonNull String endpointId, @NonNull ConnectionInfo connectionInfo) {
            if (isHostRole && (roomLocked || connectedEndpoints.size() >= maxGuests)) {
                connectionsClient.rejectConnection(endpointId);
                return;
            }
            if (!isHostRole && !connectedEndpoints.isEmpty()) {
                connectionsClient.rejectConnection(endpointId);
                return;
            }
            pendingEndpointNames.put(endpointId, connectionInfo.getEndpointName());
            connectionsClient.acceptConnection(endpointId, payloadCallback);
        }

        @Override
        public void onConnectionResult(@NonNull String endpointId, @NonNull ConnectionResolution result) {
            String peerName = pendingEndpointNames.remove(endpointId);
            if (peerName == null) peerName = "";

            JSObject event = new JSObject();
            if (result.getStatus().getStatusCode() == ConnectionsStatusCodes.STATUS_OK) {
                connectedEndpoints.put(endpointId, peerName);
                if (!isHostRole) {
                    connectionsClient.stopDiscovery();
                } else if (roomLocked || connectedEndpoints.size() >= maxGuests) {
                    connectionsClient.stopAdvertising();
                }

                event.put("connected", true);
                event.put("endpointId", endpointId);
                event.put("peerName", peerName);
                event.put("endpointIds", buildEndpointIdArray());
                event.put("peerCount", connectedEndpoints.size());
                event.put("role", isHostRole ? "host" : "guest");
                notifyListeners("connectionState", event);
            } else {
                event.put("connected", !connectedEndpoints.isEmpty());
                event.put("failedEndpointId", endpointId);
                event.put("endpointIds", buildEndpointIdArray());
                event.put("peerCount", connectedEndpoints.size());
                event.put("role", isHostRole ? "host" : "guest");
                event.put("reason", "CONNECTION_REJECTED_OR_FAILED");
                notifyListeners("connectionState", event);
            }
        }

        @Override
        public void onDisconnected(@NonNull String endpointId) {
            connectedEndpoints.remove(endpointId);
            pendingEndpointNames.remove(endpointId);

            JSObject event = new JSObject();
            event.put("connected", !connectedEndpoints.isEmpty());
            event.put("disconnectedEndpointId", endpointId);
            event.put("endpointIds", buildEndpointIdArray());
            event.put("peerCount", connectedEndpoints.size());
            event.put("role", isHostRole ? "host" : "guest");
            event.put("reason", "PEER_DISCONNECTED");
            notifyListeners("connectionState", event);
        }
    };

    private final PayloadCallback payloadCallback = new PayloadCallback() {
        @Override
        public void onPayloadReceived(@NonNull String endpointId, @NonNull Payload payload) {
            if (payload.getType() == Payload.Type.BYTES && payload.asBytes() != null) {
                String jsonStr = new String(payload.asBytes(), StandardCharsets.UTF_8);
                JSObject event = new JSObject();
                event.put("endpointId", endpointId);
                event.put("payload", jsonStr);
                notifyListeners("messageReceived", event);
            }
        }

        @Override
        public void onPayloadTransferUpdate(@NonNull String endpointId, @NonNull PayloadTransferUpdate update) {
            // Byte payloads complete immediately
        }
    };
}
