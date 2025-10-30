// --- Add your API key here ---
const API_KEY = 'ur3158067-d8a713631d48852668ade67a';
// ------------------------------------------
const API_URL = 'https://api.uptimerobot.com/v2/getMonitors';

const $monitorsList = document.getElementById('monitors-list');

function mapStatus(code){
	// UptimeRobot status codes commonly: 0=paused,1=not checked,2=up,8/9=down
	if(code === 2) return { text: '🟢 UP', cls: 'up' };
	if(code === 0) return { text: '⏸️ PAUSED', cls: 'neutral' };
	if(code === 1) return { text: '⚪ UNKNOWN', cls: 'neutral' };
	return { text: '🔴 DOWN', cls: 'down' };
}

function formatTimestamp(ts){
	if(!ts) return '—';
	// ts may be seconds or milliseconds. Normalize:
	let num = Number(ts);
	if(Number.isNaN(num)) return '—';
	if(num < 1e12) num = num * 1000; // treat as seconds
	const d = new Date(num);
	return d.toLocaleString();
}

async function fetchMonitors() {
    const payload = {
        api_key: API_KEY,
        format: "json"
    };
    try {
        const res = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const responseBody = await res.text();
        let data;
        try {
            data = JSON.parse(responseBody);
        } catch (e) {
            console.error("API response is not valid JSON:", responseBody);
            return [];
        }

        if (data.stat === "ok") {
            console.log("API Response:", data);
            if (Array.isArray(data.monitors)) {
                // Return monitors array
                return data.monitors;
            }
            // No monitors property but stat == ok
            return [];
        } else {
            // Handle API error, log the response for more details
            console.error("API Error:", responseBody);
            return [];
        }
    } catch (e) {
        console.error("Request exception:", e.message);
        return [];
    }
}

// Example usage:
fetchMonitors().then(monitors => {
    console.log("Monitors:", monitors);
});

function createMonitorCard(m) {
	const st = mapStatus(m.status);
	// derive new stats
	const intervalDisplay = (typeof m.interval !== 'undefined' && m.interval !== null) ? `${m.interval} sec` : '—';
	const timeoutDisplay = (typeof m.timeout !== 'undefined' && m.timeout !== null) ? `${m.timeout} sec` : '—';
	const createdDisplay = formatTimestamp(m.create_datetime);

	// Card HTML (show interval, timeout, created)
	const card = document.createElement('section');
	card.className = 'card monitor-card';
	card.innerHTML = `
		<h2>${m.friendly_name || m.name || '—'}</h2>
		<div class="row status-row" style="border-bottom: 1px solid white;">
			<div class="status">
				<span class="dot ${st.cls}">●</span>
				<span>${st.text}</span>
			</div>
			<div class="small meta">${`Last refreshed: ${new Date().toLocaleString()}`}</div>
		</div>
		<div class="grid">
			<div class="stat">
				<label>Interval</label>
				<div class="big">${intervalDisplay}</div>
			</div>
			<div class="stat">
				<label>Timeout</label>
				<div class="big">${timeoutDisplay}</div>
			</div>
			<div class="stat full">
				<label>Created</label>
				<div>${createdDisplay}</div>
			</div>
		</div>
		<div class="monitor-url-btn-wrap">
			<a href="${m.url || '#'}" target="_blank" class="monitor-url-btn">Visit Site</a>
		</div>
	`;

	// Optional: chart (if history available)
	let ratios = null;
	if(m.custom_uptime_ratios){
		ratios = m.custom_uptime_ratios.split('-').map(x => Number(x));
	} else if (m.custom_uptime && Array.isArray(m.custom_uptime)) {
		ratios = m.custom_uptime.map(x => Number(x));
	}
	if(ratios && ratios.length){
		const chartDiv = document.createElement('div');
		chartDiv.className = 'chart-wrap';
		const canvas = document.createElement('canvas');
		canvas.width = 300;
		canvas.height = 100;
		chartDiv.appendChild(canvas);
		card.appendChild(chartDiv);
		renderChartOnCanvas(canvas, ratios);
	}

	card.appendChild(document.createElement('footer')).className = 'card-footer';
	card.querySelector('footer').innerHTML = `<small>Auto-refresh: every 5 minutes</small>`;

	return card;
}

function renderChartOnCanvas(canvas, values){
	const labels = values.map((_,i)=> `T-${values.length-i}`);
	const cfg = {
		type: 'line',
		data: {
			labels,
			datasets:[{
				label:'Uptime %',
				data: values,
				fill: true,
				backgroundColor:'rgba(96,165,250,0.08)',
				borderColor:'#60a5fa',
				tension:0.25,
				pointRadius:2
			}]
		},
		options:{
			scales:{
				y:{
					min:0, max:100, ticks:{callback: v => v + '%'}
				}
			},
			plugins:{legend:{display:false}},
			maintainAspectRatio:false
		}
	};
	new Chart(canvas.getContext('2d'), cfg);
}

async function refreshAndUpdateUI() {
	const monitors = await fetchMonitors();
	$monitorsList.innerHTML = ''; // Only clears the monitors list, not the whole page!
	if (monitors.length > 0) {
		monitors.forEach(m => {
			$monitorsList.appendChild(createMonitorCard(m));
		});
	} else {
		const emptyCard = document.createElement('section');
		emptyCard.className = 'card monitor-card';
		emptyCard.innerHTML = `
			<h2>No monitor data</h2>
			<div class="row status-row">
				<div class="status">
					<span class="dot neutral">●</span>
					<span>No monitors found or API error</span>
				</div>
				<div class="small meta">Last refreshed: ${new Date().toLocaleString()}</div>
			</div>
			<div class="grid">
				<div class="stat"><label>Uptime</label><div class="big">—</div></div>
				<div class="stat"><label>Response time</label><div class="big">—</div></div>
				<div class="stat full"><label>Last checked</label><div>—</div></div>
			</div>
		`;
		$monitorsList.appendChild(emptyCard);
	}
}

// initial fetch + auto-refresh every 5 minutes
refreshAndUpdateUI();
setInterval(refreshAndUpdateUI, 5 * 60 * 1000);
