import React, { useState, useEffect, useRef } from 'react';
import { useSelector } from "react-redux"
import { useNavigate } from 'react-router-dom';
import './Chatbot.css';
import axios from 'axios';
import { tutorApiUrl } from '../tutorApi';
import logo from './../img/logo.png';

function Chatbot() {
  let userSituation = useSelector((state) => state.userSituation ) //채팅 상황 설정

  const navigate = useNavigate();
  let [userMessage, setUserMessage] = useState([]);
  let [tutorMessage, setTutorMessage] = useState([]);
  let [userInput, setUserInput] = useState("");
  let [conversation, setConversation] = useState(null); //전체대화 set
  let [feedback, setFeedback] = useState(null); //피드백 set
  const [completedMessageCount, setCompletedMessageCount] = useState(0);
  const startedMessageCount = useRef(0);
  const chatBoxRef = useRef(null);
  const feedbackBtn = "대화 종료하고\n피드백 받기!";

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
    const nextCount = completedMessageCount + 1;
    // 대답을 기다리는 동안 다시 렌더되어도 같은 메시지를 두 번 보내지 않는다.
    if (nextCount > userMessage.length || nextCount <= startedMessageCount.current) {
      return;
    }
    startedMessageCount.current = nextCount;

    async function sendMessage() {
      try {
        const response = await axios.post(tutorApiUrl(process.env.REACT_APP_CUSTOM_API_BASE_URL, 'tutoringSpeakWithSitu'), {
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
        setConversation(data.conversation); //전체 대화 내용을 update
      } catch (error) {
        setTutorMessage(messages => [...messages, null]);
        console.error(error);
      } finally {
        setCompletedMessageCount(nextCount);
      }
    }
    sendMessage();
  }, [completedMessageCount, userMessage, tutorMessage, userSituation]);

  const getFeedback = async () => {
    try {
      const response = await axios.post(tutorApiUrl(process.env.REACT_APP_CUSTOM_API_BASE_URL, 'getFeedback'), {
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
      <p className="text-white mt-2">음성 대화는 잠시 중단되었어요. 메시지를 입력해 주세요.</p>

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
