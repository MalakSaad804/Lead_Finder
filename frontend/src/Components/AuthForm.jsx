
import { useState } from "react";

function AuthForm() {

  const [isLogin, setIsLogin] = useState(true);

  return (
    <div>
      {isLogin ? (
        <div>
          <h2>Login</h2>

          <input
            type="email"
            placeholder="Enter Email"
          />

          <br /><br />

          <input
            type="password"
            placeholder="Enter Password"
          />

          <br /><br />

          <button>Login</button>

          <p>
            Don't have an account?
            <button onClick={() => setIsLogin(false)}>
              Register
            </button>
          </p>
        </div>
      ) : (
        <div>
          <h2>Register</h2>

          <input
            type="text"
            placeholder="Enter Name"
          />

          <br /><br />

          <input
            type="email"
            placeholder="Enter Email"
          />

          <br /><br />

          <input
            type="password"
            placeholder="Enter Password"
          />

          <br /><br />

          <button>Register</button>

          <p>
            Already have an account?
            <button onClick={() => setIsLogin(true)}>
              Login
            </button>
          </p>
        </div>
      )}
    </div>
  );
}

export default AuthForm;
