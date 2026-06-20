package com.mychat.config;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import com.mychat.principal.CustomHandshakeHandler;
import com.mychat.principal.CustomHandshakeInterceptor;

@Configuration
@EnableWebSocketMessageBroker // WebSocket 메시지 브로커 활성화
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {
	@Autowired
	private CustomHandshakeInterceptor handshakeInterceptor;

	@Override
	public void registerStompEndpoints(StompEndpointRegistry registry) {

	    registry.addEndpoint("/ws")
	            .setHandshakeHandler(new CustomHandshakeHandler())
	            .addInterceptors(handshakeInterceptor)
	            .setAllowedOriginPatterns("*")
	            .withSockJS();
	}

	@Override
	public void configureMessageBroker(MessageBrokerRegistry registry) {

	    registry.enableSimpleBroker("/topic", "/queue")
	            .setHeartbeatValue(new long[]{10000, 10000})
	            .setTaskScheduler(messageBrokerTaskScheduler());

	    registry.setApplicationDestinationPrefixes("/app");
	    registry.setUserDestinationPrefix("/user");
	}
	
	@Override
	public void configureClientInboundChannel(ChannelRegistration registration) {
	    registration.interceptors(new ChannelInterceptor() {

	        @Override
	        public Message<?> preSend(Message<?> message, MessageChannel channel) {

	            StompHeaderAccessor accessor =
	                    MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);

	            if (StompCommand.CONNECT.equals(accessor.getCommand())) {

	                Authentication user =
	                        SecurityContextHolder.getContext().getAuthentication();

//	                if (user == null || !user.isAuthenticated()) {
//
//	                    throw new IllegalArgumentException(
//	                            "Unauthenticated WebSocket connection");
//
//	                }
	                if(user != null){
	                    accessor.setUser(user);
	                }
	            }

	            return message;
	        }
	    });
	}
	
    @Bean
    public TaskScheduler messageBrokerTaskScheduler() {
        ThreadPoolTaskScheduler scheduler = new ThreadPoolTaskScheduler();
        scheduler.setPoolSize(1);
        scheduler.setThreadNamePrefix("wss-heartbeat-thread-");
        scheduler.initialize();
        return scheduler;
    }
}