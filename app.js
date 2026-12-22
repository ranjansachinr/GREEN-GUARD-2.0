const $=id=>document.getElementById(id);
const tanks={rain:{name:"Rainwater tank",last:"normal"},recovery:{name:"Recovery tank",last:"normal"}};
let toastTimer;
function toast(s){const e=$("toast");e.textContent=s;e.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove("show"),3500)}
function tankUpdate(k,v,initial=false){let n=+v,st=n<=10?"low":n>=95?"full":"normal";$(k+"Pct").textContent=n+"%";$(k+"Out").textContent=n+"%";$(k+"Fill").style.width=n+"%";$(k+"Fill").className="fill "+st;$(k+"Litres").textContent=(n/10).toFixed(1)+" / 10 L";$(k+"Status").textContent=st==="low"?"Low / Empty":st==="full"?"Full":"Normal";$(k+"Status").className="status "+st;if(!initial&&st!==tanks[k].last){if(st==="low")toast(tanks[k].name+" is low or empty.");if(st==="full")toast(tanks[k].name+" is full. Check overflow protection.");}tanks[k].last=st;alertUpdate()}
function alertUpdate(){let vals=Object.values(tanks),full=vals.some(x=>x.last==="full"),low=vals.some(x=>x.last==="low"),a=$("tankAlert");a.className="alert panel "+(full?"danger":low?"warning":"");a.querySelector("span").textContent=full||low?"!":"✓";a.querySelector("b").textContent=full?"A tank is full":low?"A tank is low or empty":"Tank levels are in the normal range";a.querySelector("p").textContent=full?"Check overflow path and stop inflow. Automatic shutoff requires hardware control.":low?"Check water availability and switch only to a suitable source.":"Low/empty threshold: 10%. Full threshold: 95%."}
["rain","recovery"].forEach(k=>{tankUpdate(k,$(k+"Slider").value,true);$(k+"Slider").addEventListener("input",e=>tankUpdate(k,e.target.value))});
$("themeBtn").onclick=()=>document.body.classList.toggle("dark");
const dateNow=new Date();const iso=d=>{let x=new Date(d.getTime()-d.getTimezoneOffset()*60000);return x.toISOString().slice(0,10)};
$("departDate").min=iso(dateNow);$("returnDate").min=iso(dateNow);
$("departDate").addEventListener("change",()=>{$("returnDate").min=$("departDate").value;if($("returnDate").value&&$("returnDate").value<$("departDate").value)$("returnDate").value=$("departDate").value});
function loadPlan(){try{let p=JSON.parse(localStorage.getItem("gg2_vacation")||"null");if(p){$("departDate").value=p.depart;$("returnDate").value=p.return;$("checkTime").value=p.time;$("scheduleMode").value=p.mode;renderPlan(p)}}catch(e){}}
function renderPlan(p){$("vacStatus").textContent=p.mode==="now"?"Vacation mode requested":"Plan saved";$("vacFeedback").textContent=`Saved in this browser: ${p.depart} to ${p.return}, checks at ${p.time}.`;}
$("saveVacation").onclick=()=>{let depart=$("departDate").value,ret=$("returnDate").value,time=$("checkTime").value,mode=$("scheduleMode").value;if(!depart||!ret||!time){toast("Please select departure date, return date and check time.");return}if(ret<depart){toast("Return date must be on or after departure date.");return}let p={depart,return:ret,time,mode,savedAt:new Date().toISOString()};localStorage.setItem("gg2_vacation",JSON.stringify(p));renderPlan(p);toast("Vacation plan saved in this browser demo.");};
$("cancelVacation").onclick=()=>{localStorage.removeItem("gg2_vacation");$("departDate").value="";$("returnDate").value="";$("vacStatus").textContent="Not scheduled";$("vacFeedback").textContent="No vacation plan saved.";toast("Browser demo plan cleared.");};
$("sproutBtn").onclick=()=>toast("SPROUT AI connection is a later integration stage.");
loadPlan();

// Live weather forecast via Open-Meteo. Bengaluru is the safe default;
// the user can explicitly grant browser location access with the location button.
const WEATHER_DEFAULT={latitude:12.9716,longitude:77.5946,label:"Bengaluru, India"};
let weatherLocation={...WEATHER_DEFAULT};
const weatherCodeText=code=>{
 if(code===0)return "Clear sky";
 if([1,2,3].includes(code))return "Mainly clear / cloudy";
 if([45,48].includes(code))return "Fog";
 if([51,53,55,56,57].includes(code))return "Drizzle";
 if([61,63,65,66,67,80,81,82].includes(code))return "Rain / showers";
 if([71,73,75,77,85,86].includes(code))return "Snow";
 if([95,96,99].includes(code))return "Thunderstorm";
 return "Variable conditions";
};
const weatherCodeIcon=code=>{
 if(code===0)return "☀";
 if([1,2].includes(code))return "🌤";
 if(code===3)return "☁";
 if([45,48].includes(code))return "🌫";
 if([51,53,55,56,57,61,63,65,66,67,80,81,82].includes(code))return "🌧";
 if([95,96,99].includes(code))return "⛈";
 return "🌥";
};
function setWeatherStatus(label,kind=""){
 const e=$("weatherStatus");e.textContent=label;e.className="pill "+kind;
}
function showWeatherError(message){
 $("weatherError").textContent=message;
 setWeatherStatus("Forecast unavailable","weather-offline");
}
function renderHourly(data){
 const wrap=$("weatherHourly"),times=data.hourly.time,temps=data.hourly.temperature_2m;
 const probs=data.hourly.precipitation_probability,codes=data.hourly.weather_code;
 const now=new Date();let start=times.findIndex(t=>new Date(t).getTime()>=now.getTime()-30*60*1000);
 if(start<0)start=0;
 wrap.innerHTML="";
 for(let i=start;i<Math.min(start+6,times.length);i++){
  const d=new Date(times[i]);const item=document.createElement("div");item.className="hour-card";
  const time=document.createElement("small");time.textContent=d.toLocaleTimeString([], {hour:"numeric"});
  const icon=document.createElement("span");icon.textContent=weatherCodeIcon(codes[i]);
  const temp=document.createElement("b");temp.textContent=Math.round(temps[i])+"°";
  const rain=document.createElement("small");rain.textContent=(probs[i]??0)+"% rain";
  item.append(time,icon,temp,rain);wrap.appendChild(item);
 }
}
async function loadWeather(){
 $("weatherError").textContent="";setWeatherStatus("Updating…");
 $("weatherUpdated").textContent="Requesting latest forecast…";
 const url=new URL("https://api.open-meteo.com/v1/forecast");
 url.search=new URLSearchParams({
  latitude:weatherLocation.latitude,longitude:weatherLocation.longitude,
  current:"temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m",
  hourly:"temperature_2m,precipitation_probability,weather_code",
  forecast_days:"2",timezone:"auto"
 }).toString();
 try{
  const response=await fetch(url.toString());
  if(!response.ok)throw new Error("Weather service returned HTTP "+response.status);
  const data=await response.json();
  if(!data.current||!data.hourly)throw new Error("Weather response was incomplete.");
  const c=data.current;
  $("weatherTemp").textContent=Math.round(c.temperature_2m)+"°C";
  $("weatherDescription").textContent=weatherCodeText(c.weather_code);
  $("weatherIcon").textContent=weatherCodeIcon(c.weather_code);
  $("weatherRain").textContent=(data.hourly.precipitation_probability?.[0]??0)+"%";
  $("weatherHumidity").textContent=Math.round(c.relative_humidity_2m)+"%";
  $("weatherWind").textContent=Math.round(c.wind_speed_10m)+" km/h";
  $("weatherPlace").textContent=weatherLocation.label;
  $("weatherUpdated").textContent="Updated "+new Date(c.time).toLocaleString();
  renderHourly(data);
  const chance=data.hourly.precipitation_probability?.[0]??0;
  $("weatherAdvice").textContent=chance>=60
   ?"Rain chance is elevated in the forecast. Recheck soil moisture and the local rain sensor before any watering."
   :"No high rain probability in the current forecast window. Water only if the soil-moisture check says it is needed.";
  setWeatherStatus("Live forecast","weather-online");
 }catch(err){
  showWeatherError("Could not load live weather. Check your internet connection and try Refresh. "+err.message);
  $("weatherUpdated").textContent="Showing no live forecast data.";
 }
}
$("weatherRefresh").addEventListener("click",loadWeather);
$("weatherLocation").addEventListener("click",()=>{
 if(!navigator.geolocation){toast("Location is not supported by this browser.");return}
 $("weatherLocation").disabled=true;
 navigator.geolocation.getCurrentPosition(pos=>{
  weatherLocation={latitude:pos.coords.latitude,longitude:pos.coords.longitude,label:"Your selected location"};
  $("weatherLocation").disabled=false;loadWeather();
 },err=>{
  $("weatherLocation").disabled=false;
  toast(err.code===1?"Location permission was denied. Using Bengaluru.":"Could not get location. Using Bengaluru.");
 },{enableHighAccuracy:false,timeout:10000,maximumAge:600000});
});
loadWeather();
setInterval(loadWeather,30*60*1000);

const SPROUT_API_URL = "https://script.google.com/macros/s/AKfycbzmE1N76DDiRagdts8NLgGKU21Fl2vtdit0pf7x-37v8ZLxqX2y27SRPHCSeBdhj1XfPA/exec";

async function sproutIdentifyPlant(file) {
  if (!file) {
    alert("Please select a plant photo.");
    return;
  }

  try {
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

    const response = await fetch(SPROUT_API_URL, {
      method: "POST",
      body: JSON.stringify({
        image: base64,
        mimeType: file.type || "image/jpeg"
      })
    });

    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error || "Plant identification failed.");
    }

    return data.result;

  } catch (error) {
    console.error("SPROUT error:", error);
    alert("SPROUT could not identify the plant: " + error.message);
  }
}
// SPROUT AI Plant Scanner
const plantPhoto = $("plantPhoto");
const plantPreview = $("plantPreview");
const identifyPlantBtn = $("identifyPlantBtn");
const plantResult = $("plantResult");

// Show selected plant photo
plantPhoto.addEventListener("change", () => {
  const file = plantPhoto.files[0];

  if (file) {
    plantPreview.src = URL.createObjectURL(file);
    plantPreview.style.display = "block";
    plantResult.style.display = "none";
  }
});

// Identify plant using Gemini AI
identifyPlantBtn.addEventListener("click", async () => {
  const file = plantPhoto.files[0];

  if (!file) {
    alert("Please select a plant photo first.");
    return;
  }

  identifyPlantBtn.disabled = true;
  identifyPlantBtn.textContent = "SPROUT is analysing...";
  plantResult.style.display = "block";
  plantResult.textContent = "Please wait. SPROUT is identifying your plant.";

  try {
    const result = await sproutIdentifyPlant(file);

    if (!result) {
      throw new Error("No identification result received.");
    }

    plantResult.textContent = result;

  } catch (error) {
    plantResult.textContent = "Identification failed: " + error.message;
  }

  identifyPlantBtn.disabled = false;
  identifyPlantBtn.textContent = "Identify with SPROUT";
});