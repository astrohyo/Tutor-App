import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSelector } from "react-redux"
import { useNavigate } from 'react-router-dom';
import { useWhisper } from '@chengsokdara/use-whisper'
import EasySpeech from 'easy-speech'
import './Chatbot.css';
import './audioRecord.css'
import axios from 'axios';
import logo from './../img/logo.png';

function Chatbot() {
  const navigate = useNavigate();
  let situNum = useSelector((state) => state.situNum ) //채팅 상황 설정
  let [userMessage, setUserMessage] = useState([]);
  let [tutorMessage, setTutorMessage] = useState([]);
  let [userInput, setUserInput] = useState("");
  let [conversation, setConversation] = useState(null); //전체대화 set
  let [TTSVoice, setTTSVoice] = useState(null); //TTS voice 설정
  let [feedback, setFeedback] = useState(null); //피드백 set
  const [completedMessageCount, setCompletedMessageCount] = useState(0);
  const startedMessageCount = useRef(0);
  const checkUpdate = completedMessageCount < userMessage.length;
  //record중인지 check
  let [checkRecording, setCheckRecording] = useState(false);
  //mic 연결 check
  const [isMicrophoneConnected, setIsMicrophoneConnected] = useState(false);
  const chatBoxRef = useRef(null);
  const feedbackBtn = "대화 종료하고 피드백 받기!💯";
  const situText = [
    "반가워요! 먼저, OPIc의 어떤 레벨을 준비하고 계시나요?",
    "Hi! It's great to see you again after such a long time. How have you been?",
    "Hey, it's great to see you at work today. How have you been doing lately?",
    "Hello, nice to meet you. Firstly, can you tell me a little bit about yourself?",
    "Hi, it's nice to meet you. How has your day been so far?",
    "Hi, it's nice to meet you. Could you please introduce about the topic of meeting?"
  ];

  //const num = [27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53]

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
      setTTSVoice(EasySpeech.voices()[2]);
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
        voice: TTSVoice,
        //pitch: 1.2,  // a little bit higher
        //rate: 1.7, // a little bit faster
        //volume: 1,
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
          situNum: situNum,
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
        setConversation(data.conversation); //전체 대화 내용을 update
        TTS(data.assistant);
      } catch (error) {
        setTutorMessage(messages => [...messages, null]);
        console.error(error);
      } finally {
        setCompletedMessageCount(nextCount);
      }
    }
    sendMessage();
  }, [completedMessageCount, userMessage, tutorMessage, situNum, TTS]);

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
      <div className="chat-box" ref={chatBoxRef}>
        <div className="chat-message tutor">
          {
            situNum === null
              ? <p>Let's start conversation!</p>
              : situNum >= 0 && situNum <= 5
                ? <p>{situText[situNum]}</p>
                : null
          }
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
      
      {/*마이크 연결되면 채팅 input 없애기*/}
      { isMicrophoneConnected ? (
        <div></div>
        ) : (
        <div className="chat-input">
          <input type="text" placeholder="Type your message here..." value={userInput} onChange={(e) => setUserInput(e.target.value)} onKeyPress={handleKeyPress} />
          <button onClick={handleSendButton}>Send</button>
        </div>
        )
      }

      {/*
        1) isMicrophoneConnected: 마이크 연결되어 있으면 버튼 표시,
        2) checkUpdate: sendMessage가 실행 중이면 비활성화, 끝났으면 활성화 -> TTS가 나오고 있는데 녹음을 하는 경우를 방지하기 위한 장치,
        3) checkRecording: 녹음 시작 전이면 Speak!, 녹음 중이면 stop 버튼 표시
      */}
      <div>
        { isMicrophoneConnected ? (
                checkUpdate ? (
                  <div className="recordBtnBox">
                    <p>AI 튜터가 대답하는 중이에요!</p>
                    <button className="recordStartBtn" disabled="disabled" onClick={() => { setCheckRecording(true); startRecording();  }}>Speak!</button>
                  </div>
                ) : (
                  <div>
                    { checkRecording ? (
                        <div className="recordBtnBox">
                          <button  className="recordStopBtn" onClick={() => { stopRecording(); setCheckRecording(false); }}>Stop</button>
                        </div>
                    ) : (
                      <div className="recordBtnBox">
                        <button className="recordStartBtn" onClick={() => { setCheckRecording(true); startRecording();  }}>Speak!</button>
                      </div>
                    )}
                  </div>
                )
          ) : (
                <div>
                  <br/>
                  <h6 style={{color: 'white', fontWeight: 'bold'}}>AI에게 말하기 위해서는 마이크 연결이 필요해요!</h6>
                </div>
            )
        }
      </div>


        {/*

        {isMicrophoneConnected ? (
          <div>
            { checkRecording ? (
                 checkUpdate ? (
                  <div className="recordBtnBox">
                      <button disabled="disabled" className="recordStopBtn" onClick={() => { stopRecording(); setCheckRecording(false); }}>Stop</button>
                    </div>
                  ) : (
                    <div className="recordBtnBox">
                      <button  className="recordStopBtn" onClick={() => { stopRecording(); setCheckRecording(false); }}>Stop</button>
                    </div>
                  )
            ) : (
              <div className="recordBtnBox">
                <button className="recordStartBtn" onClick={() => { setCheckRecording(true); startRecording();  }}>Speak!</button>
              </div>
            )}
          </div>
        ) : (
          <div>
            <br/>
            <h6 style={{color: 'white', fontWeight: 'bold'}}>AI에게 말하기 위해서는 마이크 연결이 필요해요!</h6>
          </div>
        )}
      </div>
      */}

      <div>
        <button className="mainBtn" onClick={getFeedback}>{feedbackBtn}</button>
      </div>
      <div>
        {feedback && <div className='Feedback' dangerouslySetInnerHTML={{ __html: feedback.replace(/<h3/g, '<h4 class="feedback-h4"').replace(/<h4/g, '<h4 class="feedback-h4"').replace(/<ul/g, '<ul class="feedback-ul"').replace(/<li/g, '<li class="feedback-li"') }} />}
      </div>
    </div>
  );
}

export default Chatbot;
