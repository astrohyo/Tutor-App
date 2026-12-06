import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSelector } from "react-redux"
import { useNavigate } from 'react-router-dom';
import { useWhisper } from '@chengsokdara/use-whisper'
import DetectOS from './detectOS.js'
import EasySpeech from 'easy-speech'
import './Chatbot.css';
import './audioRecord.css'
import axios from 'axios';
import logo from './../img/logo.png';

function Chatbot() {
  let userSituation = useSelector((state) => state.userSituation ) //채팅 상황 설정

  const navigate = useNavigate();
  let [userMessage, setUserMessage] = useState([]);
  let [tutorMessage, setTutorMessage] = useState([]);
  let [userInput, setUserInput] = useState("");
  let [conversation, setConversation] = useState(null); //전체대화 set
  let [TTSVoice, setTTSVoice] = useState(null); //TTS voice 설정
  let [feedback, setFeedback] = useState(null); //피드백 set
  const [completedMessageCount, setCompletedMessageCount] = useState(0);
  const startedMessageCount = useRef(0);
  //record중인지 check
  let [checkRecording, setCheckRecording] = useState(false);
  //mic 연결 check
  const [isMicrophoneConnected, setIsMicrophoneConnected] = useState(false);
  const chatBoxRef = useRef(null);
  const feedbackBtn = "대화 종료하고\n피드백 받기!";

  //MIC 설정
  useEffect(() => {
    async function checkMicrophoneConnection() {
      //mic 연결 가능 check
      const isWebRTCSupported = navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
      if (!isWebRTCSupported) {
        return;
      }
      //mic 허용 했는지 check
      const isMicrophoneConnected = await navigator.mediaDevices.getUserMedia({ audio: true })
        .then(stream => {
          stream.getTracks().forEach(track => track.stop());
          return true;
        })
        .catch(() => {
          return false;
        });
      setIsMicrophoneConnected(isMicrophoneConnected);
    }
    checkMicrophoneConnection();
  }, []);

  //OS 확인
  useEffect(() => {
    async function EasySpeechInit() {
      await EasySpeech.init();
      setTTSVoice(EasySpeech.voices()[DetectOS() === "iOS" ? 35 : 2]);
    }
    EasySpeechInit().catch(console.error);
  }, [])

  //STT
  const {
    transcript,
    startRecording,
    stopRecording,
  } = useWhisper({
    apiKey: process.env.REACT_APP_OPENAI_KEY,
    // autoStart: true,
    // nonStop: true,
    // stopTimeout: 3000,
  })

  //TTS
  const TTS = useCallback(async (tutorSpeak) => {
    try{
      await EasySpeech.init()
      console.log(TTSVoice?.name)
      const s = EasySpeech.voices();
      for(var i=0; i<s.length; i++) {
        console.log(i + s[i].name + s[i].lang);
      }
      // console.log(EasySpeech.voices())
      // console.log(k)
      // console.log(EasySpeech.voices()[k])
      await EasySpeech.speak({ 
        text: tutorSpeak,
        //voice: TTSVoice,
        //pitch: 1.2,  // a little bit higher
        //rate: 1.7, // a little bit faster
        boundary: event => console.debug('word boundary reached', event.charIndex),
      })  
    } catch(e) {
      console.log(e)
    }
  }, [TTSVoice]);

  //scroll을 아래로 내려주기 위한 코드
  useEffect(() => {
    chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
  }, [tutorMessage, userMessage]);

  const handleKeyPress = (event) => {
    if (event.key === 'Enter') handleSendButton();
  };

  function handleSendButton() {
    setUserMessage(messages => [...messages, userInput]);
    setUserInput('');
  }

  useEffect(() => {
    if (transcript.text) {
      setUserMessage(messages => [...messages, transcript.text]);
    }
  }, [transcript]);

  useEffect(() => {
    const nextCount = completedMessageCount + 1;
    // 대답을 기다리는 동안 다시 렌더되어도 같은 메시지를 두 번 보내지 않는다.
    if (nextCount > userMessage.length || nextCount <= startedMessageCount.current) {
      return;
    }
    startedMessageCount.current = nextCount;

    async function sendMessage() {
      try {
        const response = await axios.post('REDACTED_AWS_ENDPOINT', {
          situation: userSituation,
          userMessage: userMessage.slice(0, nextCount).filter((_, i) => tutorMessage[i] !== null),
          tutorMessage: tutorMessage.filter(reply => reply !== null),
        }, {
          headers: {
            //'Access-Control-Allow-Origin': "https://tutoreal.pages.dev/",
            'Content-Type': 'application/json'
          }
        });
        const data = response.data;
        setTutorMessage(messages => [...messages, data.assistant]);
        await TTS(data.assistant);
        setConversation(data.conversation); //전체 대화 내용을 update
      } catch (error) {
        setTutorMessage(messages => [...messages, null]);
        console.error(error);
      } finally {
        setCompletedMessageCount(nextCount);
      }
    }
    sendMessage();
  }, [completedMessageCount, userMessage, tutorMessage, userSituation, TTS]);

  const getFeedback = async () => {
    try {
      const response = await axios.post('REDACTED_AWS_ENDPOINT', {
        conversation: conversation,
      }, {
        headers: {
          'Content-Type': 'application/json'
        }
      });
      const data = response.data;
      setFeedback(data.feedback); //받아온 피드백 set
    } catch (error) {
      console.error(error);
    }
  }

  return (
    <div className="chat-container">
      <h1 className="chat-title">진짜 같은 인공지능 영어 튜터</h1>
      <img className="chat-logo" onClick={() => { navigate('/'); }} src={logo} alt="logoImg"/>

      <div className="userSituBox">
        <p>🔥 대화 상황 🔥</p>
        <p className="userSituContent">{userSituation}</p>
      </div>

      <div className="chat-box" ref={chatBoxRef}>
        <div className="chat-message tutor">
          <p>Please start the conversation first about what you would like to discuss!</p>
        </div>
        {userMessage.map((message, index) => (
          <React.Fragment key={index}>
            <div className="chat-message user"><p>{message}</p></div>
            {index < tutorMessage.length && (
              <div className="chat-message tutor">
                <p>{tutorMessage[index] ?? '튜터의 답변을 받지 못했어요.'}</p>
              </div>
            )}
          </React.Fragment>
        ))}
      </div>

      <div className="chat-input">
        <input type="text" placeholder="Type your message here..." value={userInput} onChange={(e) => setUserInput(e.target.value)} onKeyPress={handleKeyPress} />
        <button onClick={handleSendButton}>Send</button>
      </div>

      <div>
        {isMicrophoneConnected ? (
          <div>
            { checkRecording? (
              <button className="recordStopBtn" onClick={() => { stopRecording(); setCheckRecording(false); }}>Stop</button>
            ) : (
              <button className="recordStartBtn" onClick={() => { setCheckRecording(true); startRecording();  }}>Speak!</button>
            )}
          </div>
        ) : (
          <div>
            <br/>
            <h6 style={{color: 'white', fontWeight: 'bold'}}>마이크 연결을 확인해주세요</h6>
          </div>
        )}
      </div>

      <div>
        <button className="convFinishBtn" onClick={getFeedback}>{feedbackBtn}</button>
      </div>
      <div>
        {feedback && <div className='Feedback' dangerouslySetInnerHTML={{ __html: feedback.replace(/<h3/g, '<h4 class="feedback-h4"').replace(/<h4/g, '<h4 class="feedback-h4"').replace(/<ul/g, '<ul class="feedback-ul"').replace(/<li/g, '<li class="feedback-li"') }} />}
      </div>
      <div>
        <button className="subBtn" style={{marginRight: '30px'}} onClick={() =>{ navigate('/PreRequest')}}>
          정식 서비스 사전 신청하기✅
        </button>
      </div>
    </div>
  );
}

export default Chatbot;
