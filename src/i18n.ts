// Keys belong to features, never to a particular DOM position.
const locales=['ru','en','ja'] as const
const strings={
 challenges:['Испытания','Challenges','チャレンジ'],
 up:['Подъём','Uphill','上り'],
 down:['Спуск','Downhill','下り'],
 daily:['Заезд дня','Daily challenge','デイリー'],
 rule:['Оценка учитывает время и столкновения. Каждый удар добавляет 5 с только к оценке.','Each impact adds 5 s to your grade calculation. Your recorded time is unchanged.','接触1回につき評価タイムに5秒加算。走行記録には影響しません。'],
 event:['Испытание','Challenge','チャレンジ'],
 resume:['Продолжить','Resume','続きから'],
 free:['Свободная поездка','Free drive','フリードライブ'],
 endless:['Бесконечный маршрут','Endless drive','エンドレスドライブ'],
 sprint:['Спринт','Sprint','スプリント'],
 history:['Журнал поездок','Driving log','走行記録'],
 music:['Магнитола','Car stereo','カーオーディオ'],
 options:['Настройки','Settings','設定'],
 previous:['Предыдущая','Previous','前の曲'],
 pausePlay:['Пауза / пуск','Play / pause','再生 / 一時停止'],
 next:['Следующая','Next','次の曲'],
 volume:['Громкость','Volume','音量'],
 subwoofer:['Сабвуфер','Subwoofer','サブウーファー'],
 fader:['Перед / зад','Front / rear','前 / 後'],
 removeTrack:['Убрать трек из плейлиста','Remove track from playlist','リストから外す'],
 saveEQ:['Сохранить EQ','Store EQ','EQを保存'],recallEQ:['Мой EQ','Recall EQ','EQメモリー'],
 memorySaved:['EQ сохранён','EQ stored','保存しました'],memoryRecall:['EQ загружен','EQ recalled','呼び出しました'],
 balance:['Баланс','Balance','バランス'],
 mixEngine:['Двигатель','Engine','エンジン'],
 mixExhaust:['Выхлоп','Exhaust','マフラー'],
 mixTires:['Шины','Tires','タイヤ'],
 mixRain:['Дождь','Rain','雨音'],
 mixAmbience:['Окружение','Ambience','環境音'],
 mixMusic:['Музыка','Music','音楽'],
 import:['Мои записи','Load music','音楽を読み込む'],
 close:['В меню','Main menu','メニューへ'],
 trips:['Поездки','Trips','履歴'],
 ranking:['Рекорды','Personal bests','ランキング'],
 run:['Заезд','Drive','モード'],
 route:['Маршрут','Route','コース'],
 distance:['Путь','Distance','距離'],
 time:['Время','Time','タイム'],
 impacts:['Удары','Hits','衝突'],
 hands:['Руки водителя','Show driver','ドライバー表示'],
 brightness:['Подсветка приборов','Instrument lights','メーター照明'],
 seat:['Высота посадки','Seat height','シートの高さ'],
 seatX:['Посадка X','Seat lateral','シート左右'],
 seatZ:['Посадка Z','Seat depth','シート前後'],
 lookPitch:['Наклон взгляда','Look pitch','視線の傾き'],
 horizon:['Стабилизация горизонта','Horizon lock','水平維持'],
 optics:['Оптика камеры (bloom/CA)','Camera optics (bloom/CA)','光学効果'],
 telemetryOn:['Телеметрия FPS','FPS telemetry','FPS計測'],
 drift:['ЗАНОС','DRIFT','ドリフト'],
 pilot:['Имя пилота','Pilot name','ドライバー名'],
 mirrorsOn:['Зеркала (рендер)','Mirrors (render)','ミラー描画'],
 touchOn:['Сенсорные кнопки','Touch controls','タッチ操作'],
 fpsCap:['Лимит FPS','FPS cap','FPS上限'],
 padDeadzone:['Мёртвая зона геймпада','Gamepad deadzone','デッドゾーン'],
 padCurve:['Кривая руля геймпада','Gamepad curve','ステアリング曲線'],
 shareRoute:['Скопировать ссылку','Copy route link','リンクをコピー'],
 copied:['Ссылка скопирована!','Link copied!','コピーしました'],
 resetKeys:['Сброс клавиш','Reset keys','初期設定に戻す'],
 pressKey:['Нажмите...','Press key...','キー入力...'],
 recStart:["Записать заезд · 1080p / стерео","Record drive · 1080p / stereo","走行記録 · 1080p / ステレオ"],
 recStop:["Остановить и сохранить видео","Stop and save video","記録を終了・保存"],
 recError:["Видеозапись недоступна в этом браузере","Recording unavailable in this browser","このブラウザーでは記録できません"],
 steering:['Чувствительность руля','Steering sensitivity','ステアリング感度'],
 motion:['Движение камеры','Camera motion','視点の揺れ'],
 fov:['Поле зрения','Field of view','視野角'],
 quality:['Масштаб рендера','Render scale','描画解像度'],
 back:['Применить','Apply','適用'],
 full:['Полный экран','Full screen','全画面'],
 language:['Язык интерфейса','Language','言語'],
 rain:['Ночной дождь','Night rain','夜の雨'],
 day:['Ясный день','Clear day','快晴'],
 dusk:['Закат','Sunset','夕暮れ'],
 night:['Ясная ночь','Clear night','晴れた夜'],
 mist:['Туман','Morning fog','朝霧'],
 start:['Запустить двигатель','Start engine','エンジン始動'],
 stop:['Заглушить двигатель','Stop engine','エンジン停止'],
 left:['Отъехать влево','Steer left','左に切る'],
 right:['Отъехать вправо','Steer right','右に切る'],
 tips:['WASD - движение　 SPACE - ручник　 L - свет　 V - дворники　 M - радио　 ESC - меню','WASD - drive　 SPACE - handbrake　 L - lights　 V - wipers　 M - radio　 ESC - menu','WASD - 運転　 SPACE - サイドブレーキ　 L - ライト　 V - ワイパー　 M - ラジオ　 ESC - メニュー'],
 empty:['Здесь появятся ваши поездки','Your drives will appear here','走行履歴はありません'],
 emptyRank:['Завершите спринт на маршруте','Finish a sprint on route','スプリントを完走してください　コース'],
 shortFree:['Свободная','Free','フリー'],
 shortEndless:['Бесконечная','Endless','エンドレス'],
 km:['км','km','km'],
 m:['м','m','m'],
 kmh:['км/ч','km/h','km/h'],
 sec:['с','s','秒'],
 best:['Рекорд','Best','ベスト'],
 finish:['Финиш','Finish','ゴール'],
 unsupported:['Формат записи не поддерживается','Unsupported audio file','未対応の音声ファイルです'],
 temporary:['Записи доступны до закрытия страницы','Tracks are available only in this session','このセッションのみ再生できます'],
 help:['Управление','Controls','操作方法'],
 drive:['Движение','Drive','運転'],
 gas:['Газ','Throttle','アクセル'],
 brakePedal:['Тормоз / задний','Brake / reverse','ブレーキ / 後退'],
 steerL:['Поворот влево','Steer left','左ステア'],
 steerR:['Поворот вправо','Steer right','右ステア'],
 shiftDown:['Передача вниз','Shift down','シフトダウン'],
 shiftUp:['Передача вверх','Shift up','シフトアップ'],
 turnL:['Левый поворотник','Left signal','左ウインカー'],
 hazards:['Аварийка','Hazards','ハザード'],
 turnR:['Правый поворотник','Right signal','右ウインカー'],
 brake:['Ручной тормоз','Handbrake','サイドブレーキ'],
 gearbox:['Автомат / механика','Automatic / manual','AT / MT'],
 shift:['Передачи вниз / вверх','Shift down / up','シフトダウン / アップ'],
 beam:['Ближний / дальний','Low / high beam','ロービーム / ハイビーム'],
 fog:['Противотуманные фары','Fog lamps','フォグランプ'],
 turn:['Левый / аварийка / правый','Left / hazards / right','左 / ハザード / 右'],
 glass:['Дворники','Wipers','ワイパー'],
 engine:['Зажигание на остановке','Ignition when stopped','停車中のエンジン操作'],
 song:['Радио / выбор записи','Radio / select track','ラジオ / 選曲'],
 hud:['Интерфейс','HUD','情報表示'],
 look:['Обзор мышью','Look around','視点移動'],
 drag:['Тянуть','Drag','ドラッグ'],
 pause:['Пауза / меню','Pause / menu','一時停止 / メニュー'],
} satisfies Record<string,[string,string,string]>
type Key=keyof typeof strings
let index=0
export function tr(key:Key){return strings[key][index]}
export function setLanguage(code:string){
 index=Math.max(0,locales.findIndex(key=>key===code))
 document.documentElement.lang=locales[index]
 document.querySelectorAll<HTMLElement>('[data-i18n]').forEach(el=>{
  const label=tr(el.dataset.i18n as Key)
  if(!label)throw new Error("Unknown label "+el.dataset.i18n)
  if(el.firstChild?.nodeType===Node.TEXT_NODE)el.firstChild.textContent=label
  else el.prepend(document.createTextNode(label))
 })
 const menu=document.getElementById("language") as HTMLSelectElement
 menu.value=locales[index]
 menu.setAttribute("aria-label",tr("language"))
 document.getElementById("full")!.title=tr("full")
 const help=document.getElementById("keys")!
 help.replaceChildren()
 const keys:[string,Key][]=[['W A S D','drive'],['SPACE','brake'],['T','gearbox'],['Q / E','shift'],['I','engine'],['L','beam'],['F','fog'],['Z X C','turn'],['V','glass'],['M / [ ]','song'],['H','hud'],[tr("drag"),'look'],['ESC','pause']]
 for(const [key,name] of keys){
  const line=document.createElement("div"),k=document.createElement("kbd")
  k.textContent=key;line.append(k,tr(name));help.append(line)
 }
}
