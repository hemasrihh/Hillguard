
/* =================================
   HILLGUARD - JAVASCRIPT
   Interactive Map + Live Weather
================================= */

document.addEventListener("DOMContentLoaded", function () {

    // ELEMENT HELPER
    function show(id, value) {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = value;
        }
    }

    // =================================
    // 1. INTERACTIVE WORLD MAP
    // =================================

    const mapElement = document.getElementById("worldMap");

    let map = null;
    let marker = null;
    let latestWeather = null;
    let soilMoisture = null;

    if (mapElement && typeof L !== "undefined") {

        map = L.map("worldMap").setView([20, 0], 2);

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap contributors",
            maxZoom: 19
        }).addTo(map);

        map.on("click", function (event) {

            const latitude = event.latlng.lat;
            const longitude = event.latlng.lng;

            if (marker) {
                map.removeLayer(marker);
            }

            marker = L.marker([latitude, longitude])
                .addTo(map)
                .bindPopup("Selected monitoring location")
                .openPopup();

            show(
                "selected-location",
                latitude.toFixed(4) + ", " + longitude.toFixed(4)
            );

            getWeather(latitude, longitude);
        });
    }

    // =================================
    // 2. WEATHER INFORMATION
    // OPEN-METEO API
    // =================================

    async function getWeather(latitude, longitude) {

        show("weather-condition", "Loading weather...");
        show("weather-updated", "Fetching latest available data");

        const url =
            "https://api.open-meteo.com/v1/forecast" +
            "?latitude=" + latitude +
            "&longitude=" + longitude +
            "&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code" +
            "&timezone=auto";

        try {

            const response = await fetch(url);

            if (!response.ok) {
                throw new Error("Weather service unavailable");
            }

            const data = await response.json();

            const weather = data.current;

            latestWeather = weather;

            const temperature = weather.temperature_2m;
            const humidity = weather.relative_humidity_2m;
            const rainfall = weather.precipitation;
            const wind = weather.wind_speed_10m;

            const condition = getWeatherCondition(weather.weather_code);

            // WEATHER CARDS

            show("temperature", temperature + " °C");
            show("rainfall", rainfall + " mm");
            show("humidity", humidity + " %");
            show("wind", wind + " km/h");

            // WEATHER DETAILS

            show("weather-temp", temperature + " °C");
            show("weather-humidity", humidity + " %");
            show("weather-rain", rainfall + " mm");
            show("weather-wind", wind + " km/h");

            show("weather-condition", condition);

            show(
                "weather-location",
                latitude.toFixed(3) + ", " + longitude.toFixed(3)
            );

            show(
                "weather-updated",
                "Updated: " + new Date().toLocaleString()
            );

            updateWeatherRisk();

        } catch (error) {

            console.error("Weather error:", error);

            show("weather-condition", "Weather unavailable");
            show("weather-updated", "Please try selecting the location again");
        }
    }

    // =================================
    // 3. WEATHER CODE DESCRIPTION
    // =================================

    function getWeatherCondition(code) {

        if (code === 0) return "Clear sky";

        if ([1, 2, 3].includes(code)) {
            return "Partly cloudy";
        }

        if ([45, 48].includes(code)) {
            return "Foggy";
        }

        if ([51, 53, 55, 56, 57].includes(code)) {
            return "Drizzle";
        }

        if ([61, 63, 65, 66, 67].includes(code)) {
            return "Rain";
        }

        if ([71, 73, 75, 77].includes(code)) {
            return "Snow";
        }

        if ([80, 81, 82].includes(code)) {
            return "Rain showers";
        }

        if ([95, 96, 99].includes(code)) {
            return "Thunderstorm";
        }

        return "Weather conditions available";
    }

    // =================================
    // 4. WEATHER RISK INDICATOR
    // DEMONSTRATION ONLY
    // =================================

    function updateWeatherRisk() {

        if (!latestWeather) return;

        const rainfall = Number(latestWeather.precipitation);
        const wind = Number(latestWeather.wind_speed_10m);

        let flood = "Insufficient data";
        let landslide = "Insufficient data";

        // These thresholds are only example rules.
        // They are NOT official hazard-warning thresholds.

        if (rainfall >= 10) {
            flood = "Elevated indicator";
        } else {
            flood = "Lower indicator";
        }

        if (rainfall >= 10 && soilMoisture !== null &&
            soilMoisture >= 70) {

            landslide = "Elevated indicator";

        } else if (rainfall >= 10) {

            landslide = "Needs soil data";

        } else {

            landslide = "Lower indicator";
        }

        show("flood-risk", flood);
        show("landslide-risk", landslide);

        show(
            "weather-alert",
            rainfall >= 10
                ? "Rainfall indicator elevated. Monitor local conditions."
                : "No elevated rainfall indicator from current reading."
        );

        show(
            "weather-status",
            wind >= 40
                ? "Strong wind conditions"
                : "Weather data received"
        );
    }

    // =================================
    // 5. FC-28 SOIL SENSOR DATA
    // CALLED BY ESP32 CONNECTION LATER
    // =================================

    window.updateSoilReading = function (rawValue, moisturePercent) {

        const raw = Number(rawValue);
        const moisture = Number(moisturePercent);

        if (
            !Number.isFinite(raw) ||
            !Number.isFinite(moisture) ||
            moisture < 0 ||
            moisture > 100
        ) {
            console.error("Invalid soil sensor reading");
            return;
        }

        soilMoisture = moisture;

        show("soil-value", moisture.toFixed(1) + "%");
        show("soil-raw", raw);
        show("soil-status", getSoilStatus(moisture));

        show("sensor-connection", "Connected");
        show("sensor-time", new Date().toLocaleTimeString());

        const progress = document.getElementById("soil-progress");

        if (progress) {
            progress.style.width = moisture + "%";
        }

        show(
            "sensor-alert",
            moisture >= 70
                ? "High soil moisture reading. Continue monitoring."
                : "Soil moisture reading received."
        );

        updateWeatherRisk();
    };

    function getSoilStatus(value) {

        if (value >= 70) {
            return "High moisture";
        }

        if (value >= 35) {
            return "Moderate moisture";
        }

        return "Low moisture";
    }

    // Initial messages: no fake sensor readings

    show("sensor-connection", "Waiting for ESP32");
    show("soil-value", "--");
    show("soil-raw", "--");
    show("soil-status", "No sensor data yet");
    show("sensor-time", "--");

    show("flood-risk", "Waiting for weather data");
    show("landslide-risk", "Waiting for sensor data");

    show("weather-condition", "Select a map location");
    show("weather-updated", "No weather data yet");

});
