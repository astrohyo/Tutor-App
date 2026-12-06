import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import store from './store';

jest.mock('axios', () => ({ post: jest.fn() }));

test('opens the custom situation form from the home page', async () => {
  render(
    <Provider store={store}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Provider>
  );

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
