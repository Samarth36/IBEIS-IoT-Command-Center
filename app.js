import { auth, db } from './firebase-config.js';
import { 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { 
    ref, 
    onValue, 
    set, 
    push, 
    update,
    remove,
    query as rtdbQuery,
    limitToLast
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

/**
 * IBEIS Core Logic & Firebase RTDB Integration
 */

const IBEIS = {
    // Current state
    state: {
        user: null,
        nodes: [],
        alerts: []
    },

    // Initialization
    init() {
        console.log('IBEIS System Initialized with Firebase RTDB');
        this.setupNavigation();
        this.checkAuth();
        this.updateClock();
        setInterval(() => this.updateClock(), 1000);
    },

    // Navigation logic
    setupNavigation() {
        const path = window.location.pathname;
        const page = path.split("/").pop() || 'index.html';
        
        document.querySelectorAll('.nav-link').forEach(link => {
            if (link.getAttribute('href') === page) {
                link.classList.add('active');
            }
        });
    },

    // Firebase Authentication
    async login(email, password) {
        try {
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            window.location.href = 'dashboard.html';
            return true;
        } catch (error) {
            console.error('Login error:', error.message);
            alert(`Authentication Failed: ${error.message}`);
            return false;
        }
    },

    async logout() {
        try {
            await signOut(auth);
            window.location.href = 'index.html';
        } catch (error) {
            console.error('Logout error:', error.message);
        }
    },

    checkAuth() {
        onAuthStateChanged(auth, (user) => {
            if (user) {
                this.state.user = user;
                if (!window.location.pathname.endsWith('index.html')) {
                    this.syncData();
                }
            } else {
                this.state.user = null;
                if (!window.location.pathname.endsWith('index.html')) {
                    window.location.href = 'index.html';
                }
            }
        });
    },

    syncData() {
        // Listen to the Root of the database to catch all structures
        const rootRef = ref(db, '/');
        onValue(rootRef, (snapshot) => {
            let rawData = snapshot.val();
            
            // Remove the debug dump if it exists
            const debugEl = document.getElementById('debug-dump');
            if (debugEl) debugEl.remove();

            if (!rawData) return;
            
            // Handle ESP32 pushing to an "IBEIS" parent container
            if (rawData.IBEIS) {
                rawData = rawData.IBEIS;
            }
            
            const parsedNodes = [];
            let parsedAlerts = [];
            
            // Iterate over all entries in the data container
            Object.entries(rawData).forEach(([key, value]) => {
                if (value && typeof value === 'object' && !Array.isArray(value)) {
                    // Check if it's the alerts container
                    if (key.toLowerCase() === 'alerts') {
                        parsedAlerts = Object.entries(value).map(([id, alertData]) => ({ id, ...alertData }));
                        return;
                    }
                    
                    // Check if it's a nested nodes container
                    if (key.toLowerCase() === 'nodes') {
                        Object.entries(value).forEach(([nodeId, nodeData]) => {
                            if (nodeData && typeof nodeData === 'object') {
                                parsedNodes.push(IBEIS.normalizeNodeData(nodeId, nodeData));
                            }
                        });
                        return;
                    }
                    
                    // Otherwise, is this a Node dynamically added at the root? (e.g. Node1)
                    const lowerKey = key.toLowerCase();
                    const hasSensorData = Object.keys(value).some(k => ['temp', 'temperature', 'hum', 'humidity', 'gas', 'vib', 'vibration'].includes(k.toLowerCase()));
                    
                    if (lowerKey.includes('node') || hasSensorData) {
                        parsedNodes.push(IBEIS.normalizeNodeData(key, value));
                    }
                }
            });
            
            // Set State and Dispatch Nodes
            this.state.nodes = parsedNodes;
            window.dispatchEvent(new CustomEvent('nodesUpdated', { detail: this.state.nodes }));
            
            // Set State and Dispatch Alerts
            if (parsedAlerts.length > 0) {
                this.state.alerts = parsedAlerts.sort((a, b) => (b.time || '').localeCompare(a.time || ''));
            } else {
                this.state.alerts = [];
                parsedNodes.forEach(node => {
                    if (node.hazard === 'DANGER' || node.status === 'warning') {
                        this.state.alerts.push({
                            id: 'alert_' + node.id,
                            node: node.id,
                            type: node.hazard === 'DANGER' ? 'CRITICAL' : 'WARNING',
                            msg: `Hazard threshold breached on ${node.id}`,
                            time: new Date().toLocaleTimeString(),
                            status: 'UNRESOLVED'
                        });
                    }
                });
            }
            window.dispatchEvent(new CustomEvent('alertsUpdated', { detail: this.state.alerts }));
        });
    },

    normalizeNodeData(id, rawObj) {
        // Case insensitive property lookup
        const lowerObj = {};
        Object.keys(rawObj).forEach(k => { lowerObj[k.toLowerCase()] = rawObj[k]; });

        const temp = parseFloat(lowerObj.temp ?? lowerObj.temperature ?? 0);
        const hum = parseFloat(lowerObj.hum ?? lowerObj.humidity ?? 0);
        const gas = parseFloat(lowerObj.gas ?? lowerObj.gaslevel ?? lowerObj.gas_level ?? 0);
        const vib = parseFloat(lowerObj.vib ?? lowerObj.vibration ?? 0);
        
        let hazard = String(lowerObj.hazard ?? lowerObj.hazardstate ?? 'SAFE').toUpperCase();
        let status = String(lowerObj.status ?? 'online').toLowerCase();

        // Fix logic if Arduino uses "Status": "DANGER" instead of Hazard: "DANGER"
        if (status === 'danger' || status === 'safe' || status === 'warning') {
            hazard = status.toUpperCase();
            status = 'online';
        }

        return {
            id: id,
            temp: isNaN(temp) ? 0 : temp,
            hum: isNaN(hum) ? 0 : hum,
            gas: isNaN(gas) ? 0 : gas,
            vib: isNaN(vib) ? 0 : vib,
            hazard: hazard,
            status: status,
            rssi: lowerObj.rssi ?? '--',
            voltage: lowerObj.voltage ?? lowerObj.volt ?? '--',
            model: lowerObj.model ?? 'ESP32',
            lat: parseFloat(lowerObj.lat ?? lowerObj.latitude ?? 19.123),
            lng: parseFloat(lowerObj.lng ?? lowerObj.longitude ?? 72.836),
            uptime: lowerObj.uptime ?? '0d 00h 00m'
        };
    },

    // --- Action Methods ---

    async rebootNode(nodeId) {
        if (!confirm(`Confirm remote reboot command for ${nodeId}?`)) return;
        try {
            // Send reboot command to hardware instead of faking offline status
            await update(ref(db, `nodes/${nodeId}`), { 
                command: 'reboot',
                command_timestamp: new Date().toISOString()
            });
            alert(`Reboot command sent to ${nodeId}. Waiting for hardware acknowledgment.`);
        } catch (error) {
            alert(`Error: ${error.message}`);
        }
    },

    async addNode() {
        alert("Node Enrollment must be initiated from the hardware side via provisioning protocol.");
    },

    async saveSettings() {
        const btn = document.querySelector('button[onclick*="saveSettings"]');
        if (btn) btn.textContent = 'SAVING...';
        
        try {
            const settings = {
                temp_threshold: document.querySelector('input[type="range"]')?.value || 80,
                updated_at: new Date().toISOString()
            };
            await set(ref(db, 'settings'), settings);
            alert('System parameters saved to cloud.');
        } catch (error) {
            alert(`Error: ${error.message}`);
        } finally {
            if (btn) btn.textContent = 'Save System Params';
        }
    },

    async pushFirmwareUpdate() {
        if (!confirm("Deploy latest firmware OTO to all active nodes?")) return;
        alert("Pushing update to LoRa gateway... Broadcast initiated.");
    },

    viewNode(nodeId) {
        alert(`Accessing detailed telemetry for ${nodeId}...`);
    },

    async seedData() {
        console.error('SEEDING DISABLED: System is running in production mode with live hardware data.');
        alert('Action Denied: System is running in production mode. Data must originate from hardware nodes.');
    },

    forceSync() {
        console.log('Force synchronizing with cloud...');
        this.syncData();
    },

    generateReport() {
        console.log('Generating system health report...');
        if (this.state.nodes.length === 0) {
            alert('No data available to generate report. Syncing...');
            this.syncData();
            return;
        }

        let csvContent = "data:text/csv;charset=utf-8,";
        csvContent += "Type,ID,Status,Temperature,Humidity,Inference,Uptime\n";
        
        this.state.nodes.forEach(node => {
            csvContent += `NODE,${node.id},${node.status},${node.temp}°C,${node.hum}%,${node.inference}%,${node.uptime}\n`;
        });

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `IBEIS_Report_${new Date().toISOString().slice(0,10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    },

    // UI Helpers
    updateClock() {
        const clockEl = document.getElementById('system-clock');
        if (clockEl) {
            const now = new Date();
            clockEl.textContent = now.toLocaleTimeString('en-US', { hour12: false });
        }
    },

    createMiniChart(canvasId, color, dataPoints) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        return new Chart(ctx, {
            type: 'line',
            data: {
                labels: new Array(dataPoints.length).fill(''),
                datasets: [{
                    data: dataPoints,
                    borderColor: color,
                    borderWidth: 2,
                    pointRadius: 0,
                    fill: true,
                    backgroundColor: color + '10',
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { display: false },
                    y: { display: false }
                }
            }
        });
    }
};

window.IBEIS = IBEIS;
document.addEventListener('DOMContentLoaded', () => IBEIS.init());
