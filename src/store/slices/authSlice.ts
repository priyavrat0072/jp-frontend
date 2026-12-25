import {
    createSlice,
    createAsyncThunk,
    type PayloadAction
} from "@reduxjs/toolkit"

import { AxiosError } from "axios"
import api from "../../api/axios"
import type {User , UserRole} from "../../types"


interface RegisterPayload {
    name : string,
    email : string,
    password : string,
    role : UserRole
}

interface LoginPayload{
    email : string,
    password : string
}

interface AuthResponse{
    token : string,
    user : User
}

interface AuthState{
    user : User | null;
    token : string | null;
    loading : boolean,
    error : string | null
}

const storeToken = localStorage.getItem("token")

const initialState : AuthState = {
    user : null,
    token : storeToken,
    loading : Boolean(storeToken),
    error : null
}

const extractErrorMessage = (err:unknown , fallback : string) : string=>{
    if(err instanceof AxiosError){
        return err.response?.data?.message || fallback;
    }
    return fallback
}

export const fetchCurrentUser = createAsyncThunk<User,void,{rejectValue : string}>("auth/fetchCurrentUser", async (_,{rejectWithValue})=>{
    try {
        const {data} = await api.get("/auth/me");
        return data.user as User;
    } catch (err) {
        localStorage.removeItem("token");
        return rejectWithValue(extractErrorMessage(err , "Session expired"));
    }
})

export const loginUser = createAsyncThunk<AuthResponse , LoginPayload, {rejectValue : string}>("auth/loginUser",async(credentials, {rejectWithValue})=>{
    try{
        const {data} = await api.post("/auth/login" , credentials);
        localStorage.setItem("token",data.token)
        return {token : data.token , user : data.user}
    }catch(err){
        return rejectWithValue(extractErrorMessage(err,"Login failed"));
    }
});

export const registerUser = createAsyncThunk<AuthResponse , RegisterPayload , {rejectValue : string}>("auth/registerUser" , async (payload , {rejectWithValue})=>{
    try {
        const {data} = await api.post("/auth/register",payload);
        localStorage.setItem("token", data.token);
        return { token : data.token , user : data.user};
    } catch (err) {
        return rejectWithValue(extractErrorMessage(err , "Registration failed"))
    }
})

const authSlice = createSlice({
    name : "auth",
    initialState,
    reducers:{
        logout(state){
            localStorage.removeItem("token");
            state.user = null;
            state.token = null;
            state.loading = false;
            state.error = null
        },
        setUser(state , action : PayloadAction<User | null>){
            state.user = action.payload
        },
        updateUserFields(state, action: PayloadAction<Partial<User>>) {
            if (state.user) {
                state.user = { ...state.user, ...action.payload };
            }
        },
        clearAuthError(state){
            state.error = null;
        }
    },
    extraReducers : (builder) =>{
        builder
        // Fetch Current User
        .addCase(fetchCurrentUser.pending,(state)=>{
            state.loading = true
        })
        .addCase(fetchCurrentUser.fulfilled,(state,action)=>{
            state.loading = false;
            state.user = action.payload
        })
        .addCase(fetchCurrentUser.rejected,(state)=>{
            state.loading = false;
            state.user = null;
            state.token = null;
        })
        // Login
        .addCase(loginUser.pending,(state)=>{
            state.loading = true;
            state.error = null
        })
        .addCase(loginUser.fulfilled,(state,action)=>{
            state.loading = false;
            state.token = action.payload.token;
            state.user = action.payload.user;
        })
        .addCase(loginUser.rejected , (state ,action)=>{
            state.loading = false;
            state.error = action.payload || "Login failed";
        })
        // Register
        .addCase(registerUser.pending,(state)=>{
            state.loading = true;
            state.error = null;
        })
        .addCase(registerUser.fulfilled , (state , action)=>{
            state.loading = false;
            state.token = action.payload.token;
            state.user = action.payload.user;
        })
        .addCase(registerUser.rejected , (state , action)=>{
            state.loading = false;
            state.error = action.payload || "Registration failed"
        })
    }
})
export const {logout ,setUser, updateUserFields ,clearAuthError} = authSlice.actions
export default authSlice.reducer