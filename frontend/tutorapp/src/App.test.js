import { fireEvent, render, screen } from '@testing-library/react';
import axios from 'axios';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import store from './store';

jest.mock('axios', () => ({ post: jest.fn() }));

function renderApp(path) {
  window.history.replaceState(null, '', path);
  render(
    <Provider store={store}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Provider>
  );
}

test('opens the custom situation form from the home page', async () => {
  renderApp('/');
  fireEvent.click(screen.getByRole('button', { name: '대화 시작하기!' }));
  const customSituation = await screen.findByRole('button', { name: /내가 원하는 상황/ });
  expect(window.location.pathname).toBe('/chatStart');

  const submit = jest.fn(event => event.preventDefault());
  customSituation.form.addEventListener('submit', submit);
  fireEvent.click(customSituation);
  expect(await screen.findByRole('textbox')).toBeInTheDocument();
  expect(window.location.pathname).toBe('/chatSituation');
  expect(submit).not.toHaveBeenCalled();
});

describe('text chat without a voice key', () => {
  const presetBase = 'https://preset.example.invalid/stage';
  const customBase = 'https://custom.example.invalid/stage';
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      REACT_APP_PRESET_API_BASE_URL: presetBase + '/',
      REACT_APP_CUSTOM_API_BASE_URL: customBase,
    };
    delete process.env.REACT_APP_OPENAI_KEY;
  });

  afterEach(() => {
    process.env = originalEnv;
    window.history.replaceState(null, '', '/');
  });

  test.each([
    ['/chatWithTutor', presetBase, 'tutoringSpeak', { situNum: null }],
    ['/chatWithTutorSitu', customBase, 'tutoringSpeakWithSitu', { situation: null }],
  ])('%s sends a typed message and gets feedback', async (path, base, route, context) => {
    const message = 'Can we practice ordering lunch?';
    const reply = 'What would you like to order?';
    const conversation = [{ role: 'user', content: message }, { role: 'assistant', content: reply }];
    axios.post.mockResolvedValueOnce({ data: { assistant: reply, conversation } })
      .mockResolvedValueOnce({ data: { feedback: 'Your question was clear.' } });

    renderApp(path);
    expect(screen.getByText(/음성 대화는 잠시 중단/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /speak|stop/i })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: message } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText(reply)).toBeInTheDocument();
    expect(axios.post).toHaveBeenNthCalledWith(1, base + '/' + route,
      { ...context, userMessage: [message], tutorMessage: [] }, expect.anything());

    fireEvent.click(screen.getByRole('button', { name: /피드백 받기/ }));
    expect(await screen.findByText('Your question was clear.')).toBeInTheDocument();
    expect(axios.post).toHaveBeenNthCalledWith(2, base + '/getFeedback', { conversation }, expect.anything());
    expect(axios.post).toHaveBeenCalledTimes(2);
  });
});
